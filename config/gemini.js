import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const apiKey = process.env.GEMINI_API_KEY;
export const geminiModel = process.env.GEMINI_MODEL;

if (!apiKey) {
  throw new Error('GEMINI_API_KEY is not defined in server/.env');
}

if (!geminiModel) {
  throw new Error('GEMINI_MODEL is not defined in server/.env');
}

export const ai = new GoogleGenAI({ apiKey });

export default ai;
