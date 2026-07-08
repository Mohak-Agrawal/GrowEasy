import { parse } from 'csv-parse/sync';

export interface RawCSVRecord {
  [key: string]: string;
}

export function parseCSV(csvContent: string): RawCSVRecord[] {
  try {
    // Parse the CSV content into an array of objects
    const records = parse(csvContent, {
      columns: true, // Use the first row as column headers
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true // Handle rows with mismatched column counts gracefully
    });
    return records;
  } catch (error) {
    console.error('Error parsing CSV:', error);
    throw new Error('Invalid CSV format or parsing failed.');
  }
}

/**
 * Validates a single raw row based on GrowEasy CRM requirements:
 * "If a record contains neither email nor mobile number, then skip that record."
 * We check if any field keys look like they might contain email or phone, 
 * or if we can find any values matching email/phone patterns in the row.
 */
export function hasRequiredContactInfo(row: RawCSVRecord): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  // A simple regex to check for mobile/phone numbers (digits, +, -, brackets)
  const phoneRegex = /[0-9\-\+\(\)\s]{8,15}/;

  // Let's check values in all columns of the row to see if we can identify an email or phone number
  let hasEmail = false;
  let hasPhone = false;

  for (const key of Object.keys(row)) {
    const value = (row[key] || '').trim();
    if (!value) continue;

    // Check if value matches email format
    if (value.includes('@') && emailRegex.test(value)) {
      hasEmail = true;
    }

    // Check if value is a phone number (e.g. at least 8 digits/chars)
    // We clean up non-digit characters to count actual digits
    const digitsOnly = value.replace(/\D/g, '');
    if (digitsOnly.length >= 8 && digitsOnly.length <= 15 && phoneRegex.test(value)) {
      hasPhone = true;
    }
  }

  return hasEmail || hasPhone;
}
