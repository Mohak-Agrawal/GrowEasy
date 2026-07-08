import { NextRequest, NextResponse } from 'next/server';
import Papa from 'papaparse';

interface RawCSVRecord { [key: string]: string; }

interface GrowEasyCRMRecord {
  created_at?: string;
  name?: string;
  email?: string;
  country_code?: string;
  mobile_without_country_code?: string;
  company?: string;
  city?: string;
  state?: string;
  country?: string;
  lead_owner?: string;
  crm_status?: 'GOOD_LEAD_FOLLOW_UP' | 'DID_NOT_CONNECT' | 'BAD_LEAD' | 'SALE_DONE' | '';
  crm_note?: string;
  data_source?: string;
  possession_time?: string;
  description?: string;
}

const SYSTEM_PROMPT = `
You are an expert CRM Lead Importer AI. Your task is to map arbitrary CSV record formats to the GrowEasy CRM schema.
You will be given a batch of CSV rows. You must analyze the columns, headers, and values, and map them to our schema.

Target GrowEasy CRM schema fields:
- created_at: Lead creation date in "YYYY-MM-DD HH:mm:ss" or ISO string format.
- name: Full name of the lead.
- email: Primary email. If multiple, use first and append rest to crm_note.
- country_code: Country dial code (e.g., "+91", "+1").
- mobile_without_country_code: Mobile number without country code.
- company: Company name.
- city, state, country: Location fields.
- lead_owner: Owner/Agent email or identifier.
- crm_status: MUST be exactly one of: GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE.
- crm_note: Remarks, extra emails/phones, or any useful unmapped data.
- data_source: MUST be exactly one of: leads_on_demand, meridian_tower, eden_park, varah_swamy, sarjapur_plots. Leave blank if no match.
- possession_time: Property possession time or timeframe.
- description: Additional description.

Rules:
1. Only use the first email/mobile for main fields; put extras in crm_note.
2. crm_status must be one of the 4 allowed values; default to GOOD_LEAD_FOLLOW_UP if unknown.
3. Return ONLY valid JSON matching: { "mappedRecords": [ ...GrowEasyCRMRecord objects... ] }
`;

function hasContactInfo(row: RawCSVRecord): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  for (const val of Object.values(row)) {
    const v = (val || '').trim();
    if (v.includes('@') && emailRegex.test(v)) return true;
    const digits = v.replace(/\D/g, '');
    if (digits.length >= 8 && digits.length <= 15) return true;
  }
  return false;
}

async function callGemini(apiKey: string, records: RawCSVRecord[]): Promise<GrowEasyCRMRecord[]> {
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: 'gemini-1.5-flash',
    generationConfig: { responseMimeType: 'application/json' },
  });
  const prompt = `${SYSTEM_PROMPT}\n\nRecords to map:\n${JSON.stringify(records, null, 2)}`;
  const result = await model.generateContent(prompt);
  const parsed = JSON.parse(result.response.text());
  return parsed.mappedRecords || [];
}

async function callOpenAI(apiKey: string, records: RawCSVRecord[]): Promise<GrowEasyCRMRecord[]> {
  const OpenAI = (await import('openai')).default;
  const client = new OpenAI({ apiKey });
  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `Records to map:\n${JSON.stringify(records, null, 2)}` },
    ],
  });
  const parsed = JSON.parse(response.choices[0].message.content || '{}');
  return parsed.mappedRecords || [];
}

function mockMapper(records: RawCSVRecord[]): GrowEasyCRMRecord[] {
  return records.map(record => {
    const keys = Object.keys(record);
    const nameKey = keys.find(k => /name|first|last/i.test(k));
    const emailKey = keys.find(k => /email|mail/i.test(k));
    const phoneKey = keys.find(k => /phone|mobile|number|contact/i.test(k));
    const companyKey = keys.find(k => /company|org|business/i.test(k));
    const cityKey = keys.find(k => /city/i.test(k));
    const stateKey = keys.find(k => /state/i.test(k));
    const countryKey = keys.find(k => /country/i.test(k));
    const statusKey = keys.find(k => /status/i.test(k));
    const sourceKey = keys.find(k => /source|campaign/i.test(k));
    const notesKey = keys.find(k => /note|remark|comment/i.test(k));
    const descKey = keys.find(k => /desc/i.test(k));
    const dateKey = keys.find(k => /date|time|created/i.test(k));

    const emails = emailKey ? record[emailKey].split(/[,;\s]+/).filter(Boolean) : [];
    const phones = phoneKey ? record[phoneKey].split(/[,;\s]+/).filter(Boolean) : [];
    const mobile = phones[0] || '';
    let countryCode = '+91';
    let mobileWithout = mobile.replace(/\D/g, '');
    if (mobile.startsWith('+')) {
      const m = mobile.match(/^(\+\d{1,4})(.*)$/);
      if (m) { countryCode = m[1]; mobileWithout = m[2].replace(/\D/g, ''); }
    }

    let crmStatus: any = 'GOOD_LEAD_FOLLOW_UP';
    if (statusKey) {
      const v = record[statusKey].toUpperCase();
      if (v.includes('CONNECT') || v.includes('BUSY')) crmStatus = 'DID_NOT_CONNECT';
      else if (v.includes('BAD') || v.includes('SPAM')) crmStatus = 'BAD_LEAD';
      else if (v.includes('SALE') || v.includes('WON')) crmStatus = 'SALE_DONE';
    }

    let dataSource: any = '';
    if (sourceKey) {
      const v = record[sourceKey].toLowerCase();
      if (v.includes('demand')) dataSource = 'leads_on_demand';
      else if (v.includes('meridian') || v.includes('tower')) dataSource = 'meridian_tower';
      else if (v.includes('eden') || v.includes('park')) dataSource = 'eden_park';
      else if (v.includes('varah') || v.includes('swamy')) dataSource = 'varah_swamy';
      else if (v.includes('sarjapur')) dataSource = 'sarjapur_plots';
    }

    let crmNote = notesKey ? record[notesKey] : '';
    if (emails.length > 1) crmNote += ` Extra Emails: ${emails.slice(1).join(', ')}`;
    if (phones.length > 1) crmNote += ` Extra Phones: ${phones.slice(1).join(', ')}`;

    let createdAt = new Date().toISOString().replace('T', ' ').substring(0, 19);
    if (dateKey && record[dateKey]) {
      const d = new Date(record[dateKey]);
      if (!isNaN(d.getTime())) createdAt = d.toISOString().replace('T', ' ').substring(0, 19);
    }

    return {
      created_at: createdAt,
      name: nameKey ? record[nameKey] : '',
      email: emails[0] || '',
      country_code: countryCode,
      mobile_without_country_code: mobileWithout,
      company: companyKey ? record[companyKey] : '',
      city: cityKey ? record[cityKey] : '',
      state: stateKey ? record[stateKey] : '',
      country: countryKey ? record[countryKey] : '',
      lead_owner: 'agent@groweasy.ai',
      crm_status: crmStatus,
      crm_note: crmNote.trim(),
      data_source: dataSource,
      possession_time: '',
      description: descKey ? record[descKey] : '',
    };
  }).filter(r => r.email || r.mobile_without_country_code);
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const geminiKey = (formData.get('geminiKey') as string || '').trim();
    const openaiKey = (formData.get('openaiKey') as string || '').trim();

    if (!file) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
    }

    const csvText = await file.text();
    const parsed = Papa.parse<RawCSVRecord>(csvText, { header: true, skipEmptyLines: true });
    const allRecords: RawCSVRecord[] = parsed.data;

    if (allRecords.length === 0) {
      return NextResponse.json({ success: true, records: [], totalImported: 0, totalSkipped: 0, totalProcessed: 0 });
    }

    const validRecords = allRecords.filter(hasContactInfo);
    const skippedCount = allRecords.length - validRecords.length;

    const BATCH = 15;
    const mappedRecords: GrowEasyCRMRecord[] = [];

    for (let i = 0; i < validRecords.length; i += BATCH) {
      const batch = validRecords.slice(i, i + BATCH);
      try {
        if (geminiKey) {
          mappedRecords.push(...await callGemini(geminiKey, batch));
        } else if (openaiKey) {
          mappedRecords.push(...await callOpenAI(openaiKey, batch));
        } else {
          mappedRecords.push(...mockMapper(batch));
        }
      } catch (err) {
        console.error('AI batch failed, using mock mapper:', err);
        mappedRecords.push(...mockMapper(batch));
      }
    }

    return NextResponse.json({
      success: true,
      records: mappedRecords,
      totalImported: mappedRecords.length,
      totalSkipped: skippedCount,
      totalProcessed: allRecords.length,
      usedAI: !!(geminiKey || openaiKey),
    });
  } catch (err: any) {
    console.error('Import error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
