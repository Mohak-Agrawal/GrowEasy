import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import { RawCSVRecord } from '../utils/csv';

export interface GrowEasyCRMRecord {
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
  data_source?: 'leads_on_demand' | 'meridian_tower' | 'eden_park' | 'varah_swamy' | 'sarjapur_plots' | '';
  possession_time?: string;
  description?: string;
}

export interface ProcessingResult {
  records: GrowEasyCRMRecord[];
  skippedCount: number;
}

// System prompt to guide mapping
const SYSTEM_PROMPT = `
You are an expert CRM Lead Importer AI. Your task is to map arbitrary CSV record formats to the GrowEasy CRM schema.
You will be given a batch of CSV rows. You must analyze the columns, headers, and values, and map them to our schema.

Target GrowEasy CRM schema fields:
- created_at: Lead creation date. MUST be in a format parseable by JavaScript's new Date(created_at), e.g., "YYYY-MM-DD HH:mm:ss" or ISO string.
- name: Full name of the lead.
- email: Primary email address. If multiple emails exist, use the FIRST one, and append any remaining emails to crm_note.
- country_code: Country dial code (e.g., "+91", "+1").
- mobile_without_country_code: Mobile number without country code. If multiple numbers exist, use the FIRST one, and append any remaining numbers to crm_note.
- company: Company name.
- city: City.
- state: State.
- country: Country.
- lead_owner: Owner/Agent email or identifier.
- crm_status: MUST be EXACTLY one of: GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE. Map any status in input to the closest match.
- crm_note: Lead remarks, comments, follow-up info, additional emails/phones, or any unmapped columns that contain useful data.
- data_source: MUST be EXACTLY one of: leads_on_demand, meridian_tower, eden_park, varah_swamy, sarjapur_plots. If you cannot confidently match any of these, leave it blank ("").
- possession_time: Property possession time or timeframe.
- description: Additional description or text.

Strict Rules:
1. Validate email and mobile formats: If multiple emails/mobiles are found, only use the first for the main fields, and put the rest in crm_note.
2. For crm_status, only choose from the 4 allowed values. If none are specified, default to a reasonable value based on notes/remarks (or "GOOD_LEAD_FOLLOW_UP" if unknown).
3. If a record has neither an email nor a mobile number, skip/omit it from your returned records list.
4. Ensure each output record matches the JSON structure of GrowEasyCRMRecord.
5. Return your response as a valid JSON object matching this schema:
{
  "mappedRecords": [
     // array of GrowEasyCRMRecord objects
  ]
}
Do not include any extra text, only the raw JSON.
`;

export class AIService {
  private geminiClient: any = null;
  private openaiClient: OpenAI | null = null;

  constructor() {
    const geminiKey = process.env.GEMINI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    if (geminiKey) {
      // Initialize Gemini Client
      this.geminiClient = new GoogleGenerativeAI(geminiKey);
    }


    if (openaiKey) {
      this.openaiClient = new OpenAI({ apiKey: openaiKey });
    }
  }

  public async mapBatch(records: RawCSVRecord[]): Promise<GrowEasyCRMRecord[]> {
    const recordsStr = JSON.stringify(records, null, 2);
    
    // Attempt Gemini first, then OpenAI, then fallback/error
    if (this.geminiClient) {
      try {
        const model = this.geminiClient.getGenerativeModel({
          model: 'gemini-1.5-flash',
          generationConfig: {
            responseMimeType: 'application/json',
          },
        });

        const prompt = `${SYSTEM_PROMPT}\n\nHere are the records to map:\n${recordsStr}`;
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        const parsed = JSON.parse(text);
        return parsed.mappedRecords || [];
      } catch (error) {
        console.error('Gemini processing failed, falling back to OpenAI if available:', error);
      }
    }

    if (this.openaiClient) {
      try {
        const response = await this.openaiClient.chat.completions.create({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: `Here are the records to map:\n${recordsStr}` }
          ],
        });

        const content = response.choices[0].message.content || '{}';
        const parsed = JSON.parse(content);
        return parsed.mappedRecords || [];
      } catch (error) {
        console.error('OpenAI processing failed:', error);
        throw new Error('AI processing failed on both engines.');
      }
    }

    // Local dry run mode if no keys are provided - useful for presentation / local testing
    console.warn('NO API KEYS DETECTED. Running in Rule-Based mock LLM fallback mode.');
    return this.mockMapper(records);
  }

  /**
   * High quality mock mapper to ensure the application works fully even without API keys.
   */
  private mockMapper(records: RawCSVRecord[]): GrowEasyCRMRecord[] {
    return records.map(record => {
      const keys = Object.keys(record);
      
      // Look for name
      const nameKey = keys.find(k => /name|first|last/i.test(k));
      const name = nameKey ? record[nameKey] : '';

      // Look for email
      const emailKey = keys.find(k => /email|mail/i.test(k));
      let email = '';
      let extraEmails: string[] = [];
      if (emailKey) {
        const emails = record[emailKey].split(/[,;\s]+/).map(e => e.trim()).filter(Boolean);
        if (emails.length > 0) {
          email = emails[0];
          extraEmails = emails.slice(1);
        }
      }

      // Look for phone/mobile
      const phoneKey = keys.find(k => /phone|mobile|number|contact/i.test(k));
      let mobile = '';
      let extraMobiles: string[] = [];
      if (phoneKey) {
        const phones = record[phoneKey].split(/[,;\s]+/).map(p => p.trim()).filter(Boolean);
        if (phones.length > 0) {
          mobile = phones[0];
          extraMobiles = phones.slice(1);
        }
      }

      // If mobile, extract country code (+91, etc.)
      let countryCode = '+91'; // default helper
      let mobileWithoutCountryCode = mobile;
      if (mobile.startsWith('+')) {
        const match = mobile.match(/^(\+\d{1,4})(.*)$/);
        if (match) {
          countryCode = match[1];
          mobileWithoutCountryCode = match[2].replace(/\D/g, '');
        }
      } else {
        mobileWithoutCountryCode = mobile.replace(/\D/g, '');
      }

      // Look for company
      const companyKey = keys.find(k => /company|org|business/i.test(k));
      const company = companyKey ? record[companyKey] : '';

      // Look for city/state/country
      const cityKey = keys.find(k => /city/i.test(k));
      const stateKey = keys.find(k => /state/i.test(k));
      const countryKey = keys.find(k => /country/i.test(k));
      const city = cityKey ? record[cityKey] : '';
      const state = stateKey ? record[stateKey] : '';
      const country = countryKey ? record[countryKey] : '';

      // Look for status
      const statusKey = keys.find(k => /status/i.test(k));
      let crmStatus: any = 'GOOD_LEAD_FOLLOW_UP';
      if (statusKey) {
        const val = record[statusKey].toUpperCase();
        if (val.includes('CONNECT') || val.includes('BUSY') || val.includes('NO_ANSWER')) {
          crmStatus = 'DID_NOT_CONNECT';
        } else if (val.includes('BAD') || val.includes('NOT_INTERESTED') || val.includes('SPAM')) {
          crmStatus = 'BAD_LEAD';
        } else if (val.includes('SALE') || val.includes('DONE') || val.includes('WON') || val.includes('CLOSED')) {
          crmStatus = 'SALE_DONE';
        }
      }

      // Look for data source
      const sourceKey = keys.find(k => /source|campaign/i.test(k));
      let dataSource: any = '';
      if (sourceKey) {
        const val = record[sourceKey].toLowerCase();
        if (val.includes('demand')) dataSource = 'leads_on_demand';
        else if (val.includes('meridian') || val.includes('tower')) dataSource = 'meridian_tower';
        else if (val.includes('eden') || val.includes('park')) dataSource = 'eden_park';
        else if (val.includes('varah') || val.includes('swamy')) dataSource = 'varah_swamy';
        else if (val.includes('sarjapur')) dataSource = 'sarjapur_plots';
      }

      // Notes and description
      const notesKey = keys.find(k => /note|remark|comment/i.test(k));
      let crmNote = notesKey ? record[notesKey] : '';
      if (extraEmails.length > 0) {
        crmNote += ` (Extra Emails: ${extraEmails.join(', ')})`;
      }
      if (extraMobiles.length > 0) {
        crmNote += ` (Extra Phones: ${extraMobiles.join(', ')})`;
      }

      const descKey = keys.find(k => /desc/i.test(k));
      const description = descKey ? record[descKey] : '';

      // created_at date
      const dateKey = keys.find(k => /date|time|created/i.test(k));
      let createdAt = new Date().toISOString().replace('T', ' ').substring(0, 19);
      if (dateKey && record[dateKey]) {
        try {
          const d = new Date(record[dateKey]);
          if (!isNaN(d.getTime())) {
            createdAt = d.toISOString().replace('T', ' ').substring(0, 19);
          }
        } catch {}
      }

      return {
        created_at: createdAt,
        name,
        email,
        country_code: countryCode,
        mobile_without_country_code: mobileWithoutCountryCode,
        company,
        city,
        state,
        country,
        lead_owner: 'agent@groweasy.ai',
        crm_status: crmStatus,
        crm_note: crmNote,
        data_source: dataSource,
        possession_time: '',
        description
      };
    }).filter(record => record.email || record.mobile_without_country_code);
  }
}
