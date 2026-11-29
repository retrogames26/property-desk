import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import {
  addMinutesToTime,
  checkSlotConflicts,
  findAvailableSlots,
  type EngineAgent,
  type EngineProperty,
  type EngineVisit,
} from './src/utils/schedulingEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
  projectId: string;
};

const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAdminAuth(adminApp);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function requireFirebaseAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication token is required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Verified email is required.' });
      return;
    }
    res.locals.user = decoded;
    next();
  } catch (err) {
    console.error('Token verification failed:', err);
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'blackthorn-property-desk' });
});

// Backend availability validation before Firestore booking commit
app.post('/api/ai/validate-booking', requireFirebaseAuth, (req, res) => {
  const body = req.body as {
    property?: EngineProperty;
    agent?: EngineAgent;
    visitDate?: string;
    startTime?: string;
    existingVisits?: EngineVisit[];
    ignoreVisitId?: string;
  };

  if (
    !body?.property ||
    !body?.agent ||
    !body?.visitDate ||
    !body?.startTime ||
    !Array.isArray(body?.existingVisits)
  ) {
    res.status(400).json({ approved: false, error: 'Missing required booking validation fields.' });
    return;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.visitDate) || !/^\d{2}:\d{2}$/.test(body.startTime)) {
    res.status(400).json({ approved: false, error: 'Invalid date or time format.' });
    return;
  }

  const endTime = addMinutesToTime(body.startTime, body.property.visitDuration || 45);
  const conflicts = checkSlotConflicts({
    property: body.property,
    agent: body.agent,
    visitDate: body.visitDate,
    startTime: body.startTime,
    endTime,
    existingVisits: body.existingVisits,
    ignoreVisitId: body.ignoreVisitId,
  });

  if (conflicts.length > 0) {
    res.status(409).json({
      approved: false,
      conflicts,
      error: conflicts[0],
    });
    return;
  }

  res.json({
    approved: true,
    visitDate: body.visitDate,
    startTime: body.startTime,
    endTime,
    assignedAgentId: body.agent.agentId,
    assignedAgentEmail: body.agent.email,
    propertyId: body.property.propertyId,
  });
});

// Structured AI Scheduling Assistant
app.post('/api/ai/schedule', requireFirebaseAuth, async (req, res) => {
  try {
    const body = req.body as {
      clientName?: string;
      clientPhone?: string;
      clientEmail?: string;
      realtorName?: string;
      realtorAgency?: string;
      property?: EngineProperty;
      agents?: EngineAgent[];
      existingVisits?: EngineVisit[];
      preferredDate?: string;
      preferredTime?: string;
      alternativeDates?: string[];
      requirements?: string;
      preferredAgentId?: string;
    };

    if (
      !body?.property ||
      !Array.isArray(body?.agents) ||
      !Array.isArray(body?.existingVisits) ||
      !body.preferredDate ||
      !body.preferredTime
    ) {
      res.status(400).json({ error: 'Missing required scheduling parameters.' });
      return;
    }

    const availability = findAvailableSlots({
      property: body.property,
      agents: body.agents,
      existingVisits: body.existingVisits,
      preferredDate: body.preferredDate,
      preferredTime: body.preferredTime,
      alternativeDates: body.alternativeDates ?? [],
      preferredAgentId: body.preferredAgentId,
    });

    const status = availability.preferredSlotAvailable
      ? 'slot_found'
      : availability.recommendedSlot
      ? 'conflict_with_alternatives'
      : 'no_availability';

    const ai = getGeminiClient();
    const promptPayload = {
      clientName: body.clientName || 'Client',
      realtorName: body.realtorName || 'Unassigned Referral',
      realtorAgency: body.realtorAgency || '',
      propertyName: body.property.propertyName,
      visitDurationMinutes: body.property.visitDuration,
      preferredDate: body.preferredDate,
      preferredTime: body.preferredTime,
      alternativeDates: body.alternativeDates ?? [],
      requirements: body.requirements || 'None specified',
      deterministicAvailability: {
        preferredSlotAvailable: availability.preferredSlotAvailable,
        conflictsDetected: availability.conflictsDetected,
        recommendedSlot: availability.recommendedSlot,
        alternatives: availability.alternatives,
      },
    };

    const aiResponse = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Analyze this internal property visit scheduling result and explain clearly why the recommended slot is suitable (or why no slot exists) without inventing any new dates/times outside deterministicAvailability:\n${JSON.stringify(promptPayload)}`,
      config: {
        systemInstruction:
          'You are the internal scheduling analyst for Blackthorn Property Desk. Be concise (2-4 sentences). Never invent availability outside deterministicAvailability. Always remind that the referral realtor is kept separate from the assigned internal viewing agent, and never claim a booking is confirmed until saved.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            explanation: {
              type: Type.STRING,
              description: 'Concise explanation of slot suitability, conflict reasoning, and requirement alignment.',
            },
          },
          required: ['explanation'],
        },
      },
    });

    let explanation = availability.recommendedSlot?.reason ?? 'No conflict-free slots are available in the requested window.';
    try {
      const parsed = JSON.parse((aiResponse.text ?? '{}').trim()) as { explanation?: string };
      if (parsed.explanation) explanation = parsed.explanation;
    } catch {
      // Keep deterministic explanation if JSON parse fails
    }

    res.json({
      status,
      recommendedSlot: availability.recommendedSlot,
      alternatives: availability.alternatives,
      conflictsDetected: availability.conflictsDetected,
      explanation,
    });
  } catch (err) {
    console.error('AI schedule error:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to run AI scheduling assistant.',
    });
  }
});

// Natural-Language AI Assistant Interface
app.post('/api/ai/chat', requireFirebaseAuth, async (req, res) => {
  try {
    const body = req.body as {
      message?: string;
      todayIso?: string;
      properties?: Array<EngineProperty & { address?: string; price?: number }>;
      agents?: EngineAgent[];
      existingVisits?: EngineVisit[];
      realtors?: Array<{ realtorId: string; fullName: string; agencyName: string; phoneNumber: string; email: string }>;
    };

    if (!body?.message || !Array.isArray(body.properties) || !Array.isArray(body.agents)) {
      res.status(400).json({ error: 'Message, properties, and agents are required.' });
      return;
    }

    const todayIso = body.todayIso && /^\d{4}-\d{2}-\d{2}$/.test(body.todayIso)
      ? body.todayIso
      : new Date().toISOString().slice(0, 10);

    const ai = getGeminiClient();
    const extractionPrompt = {
      todayIso,
      userMessage: body.message,
      availableProperties: body.properties.map((p) => ({
        propertyId: p.propertyId,
        propertyName: p.propertyName,
        address: p.address ?? '',
        active: p.active,
      })),
      knownRealtors: (body.realtors ?? []).map((r) => ({
        realtorId: r.realtorId,
        fullName: r.fullName,
        agencyName: r.agencyName,
      })),
    };

    const parsedResp = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Extract structured property visit booking parameters from the user's request relative to todayIso (${todayIso}):\n${JSON.stringify(extractionPrompt)}`,
      config: {
        systemInstruction:
          'Extract property visit request fields from natural language. Match propertyId against availableProperties by closest name/address (or leave empty if ambiguous/missing). Convert relative dates like "tomorrow" or weekdays into YYYY-MM-DD based on todayIso. Convert times into 24-hour HH:MM (default 10:00 if unspecified). Keep referral realtor separate from internal viewing agents. Output valid JSON matching the schema.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            clientName: { type: Type.STRING },
            clientPhone: { type: Type.STRING },
            clientEmail: { type: Type.STRING },
            realtorName: { type: Type.STRING },
            realtorAgency: { type: Type.STRING },
            realtorPhone: { type: Type.STRING },
            realtorEmail: { type: Type.STRING },
            propertyId: { type: Type.STRING },
            preferredDate: { type: Type.STRING },
            preferredTime: { type: Type.STRING },
            requirements: { type: Type.STRING },
            missingFields: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['clientName', 'propertyId', 'preferredDate', 'preferredTime', 'missingFields'],
        },
      },
    });

    const extracted = JSON.parse((parsedResp.text ?? '{}').trim()) as {
      clientName?: string;
      clientPhone?: string;
      clientEmail?: string;
      realtorName?: string;
      realtorAgency?: string;
      realtorPhone?: string;
      realtorEmail?: string;
      propertyId?: string;
      preferredDate?: string;
      preferredTime?: string;
      requirements?: string;
      missingFields?: string[];
    };

    const matchedProperty =
      body.properties.find((p) => p.propertyId === extracted.propertyId) ?? body.properties[0];

    const preferredDate =
      extracted.preferredDate && /^\d{4}-\d{2}-\d{2}$/.test(extracted.preferredDate)
        ? extracted.preferredDate
        : todayIso;
    const preferredTime =
      extracted.preferredTime && /^\d{2}:\d{2}$/.test(extracted.preferredTime)
        ? extracted.preferredTime
        : '10:00';

    if (!matchedProperty || !extracted.clientName?.trim()) {
      res.json({
        reply:
          'Please specify the client name and which property they would like to visit (for example: "Schedule Rahul Sharma to visit Ravenscroft Stone Manor tomorrow at 11:00").',
        needsClarification: true,
        missingFields: extracted.missingFields ?? ['clientName', 'property'],
        proposal: null,
      });
      return;
    }

    const availability = findAvailableSlots({
      property: matchedProperty,
      agents: body.agents,
      existingVisits: body.existingVisits ?? [],
      preferredDate,
      preferredTime,
    });

    const summaryPrompt = {
      clientName: extracted.clientName,
      propertyName: matchedProperty.propertyName,
      preferredDate,
      preferredTime,
      recommendedSlot: availability.recommendedSlot,
      alternatives: availability.alternatives,
      conflictsDetected: availability.conflictsDetected,
    };

    const replyResp = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Write a crisp, helpful desk assistant response summarizing this verified availability check:\n${JSON.stringify(summaryPrompt)}`,
      config: {
        systemInstruction:
          'Summarize the verified slot recommendation or conflicts in 2-3 clear sentences. State clearly that the user can review and click Validate & Confirm Booking to persist the visit to Firestore.',
      },
    });

    const cleanClientSlug = extracted.clientName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'client';
    const cleanRealtorSlug = (extracted.realtorName || 'referral').toLowerCase().replace(/[^a-z0-9]/g, '') || 'realtor';

    res.json({
      reply:
        replyResp.text?.trim() ||
        (availability.recommendedSlot
          ? `Prepared a verified slot for ${extracted.clientName} at ${matchedProperty.propertyName} on ${availability.recommendedSlot.visitDate} (${availability.recommendedSlot.startTime}–${availability.recommendedSlot.endTime}) with ${availability.recommendedSlot.agentName}.`
          : `No open slots were found for ${matchedProperty.propertyName} around ${preferredDate}.`),
      needsClarification: false,
      missingFields: [],
      proposal: {
        clientName: extracted.clientName.trim(),
        clientPhone: extracted.clientPhone?.trim() || '+1-555-0140',
        clientEmail: extracted.clientEmail?.trim() || `${cleanClientSlug}@client.example.com`,
        realtorName: extracted.realtorName?.trim() || 'Direct Desk Inquiry',
        realtorAgency: extracted.realtorAgency?.trim() || 'Independent Referral',
        realtorPhone: extracted.realtorPhone?.trim() || '+1-555-0190',
        realtorEmail: extracted.realtorEmail?.trim() || `${cleanRealtorSlug}@agency.example.com`,
        propertyId: matchedProperty.propertyId,
        propertyName: matchedProperty.propertyName,
        requirements: extracted.requirements?.trim() || body.message.trim().slice(0, 400),
        preferredDate,
        preferredTime,
        recommendedSlot: availability.recommendedSlot,
        alternatives: availability.alternatives,
        conflictsDetected: availability.conflictsDetected,
      },
    });
  } catch (err) {
    console.error('AI chat error:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'AI assistant failed to process request.',
    });
  }
});

async function startServer() {
  const port = 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Blackthorn Property Desk listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
