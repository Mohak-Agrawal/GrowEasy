import express from 'express';
import cors from 'cors';
import multer from 'multer';
import dotenv from 'dotenv';
import { parseCSV, hasRequiredContactInfo, RawCSVRecord } from './utils/csv';
import { AIService, GrowEasyCRMRecord } from './services/ai.service';

dotenv.config();

const app = express();
const port = process.env.PORT || 5001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Setup multer for memory storage uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

const aiService = new AIService();

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

// Import CSV API
app.post('/api/import', upload.single('file'), async (req, res) => {
  try {
    let rawRecords: RawCSVRecord[] = [];

    // Check if file was uploaded, or if raw JSON records were sent
    if (req.file) {
      const csvContent = req.file.buffer.toString('utf-8');
      rawRecords = parseCSV(csvContent);
    } else if (req.body && Array.isArray(req.body.records)) {
      rawRecords = req.body.records;
    } else {
      return res.status(400).json({ error: 'Please upload a CSV file or provide records in the request body.' });
    }

    if (rawRecords.length === 0) {
      return res.json({
        success: true,
        records: [],
        skippedCount: 0,
        totalImported: 0,
        totalSkipped: 0
      });
    }

    // Filter out records that don't have email OR mobile number
    const validRecords: RawCSVRecord[] = [];
    let skippedCount = 0;

    for (const record of rawRecords) {
      if (hasRequiredContactInfo(record)) {
        validRecords.push(record);
      } else {
        skippedCount++;
      }
    }

    // Batch process valid records using AI Mapping Service
    const batchSize = 15; // Process in batches of 15
    const mappedRecords: GrowEasyCRMRecord[] = [];

    for (let i = 0; i < validRecords.length; i += batchSize) {
      const batch = validRecords.slice(i, i + batchSize);
      console.log(`Processing batch ${Math.floor(i / batchSize) + 1} of ${Math.ceil(validRecords.length / batchSize)}...`);
      
      try {
        const batchResults = await aiService.mapBatch(batch);
        mappedRecords.push(...batchResults);
      } catch (err) {
        console.error(`Error processing batch starting at index ${i}:`, err);
        // We can choose to fail the request or continue. Let's continue or implement a retry mechanism.
        // For robustness, if a batch fails, we'll try running a single-by-single dry-run or mock mapping to prevent total failure.
        try {
          // Retry logic (fallback)
          const fallbackResults = await aiService.mapBatch(batch);
          mappedRecords.push(...fallbackResults);
        } catch {
          // If it fails again, skip this batch's AI mapping and add skipped count
          skippedCount += batch.length;
        }
      }
    }

    res.json({
      success: true,
      records: mappedRecords,
      totalImported: mappedRecords.length,
      totalSkipped: skippedCount,
      totalProcessed: rawRecords.length
    });

  } catch (error: any) {
    console.error('Import error:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

app.listen(port, () => {
  console.log(`GrowEasy Backend listening at http://localhost:${port}`);
});
