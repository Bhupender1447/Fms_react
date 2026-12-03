import axios from 'axios';
import { BASE_URL } from '../config';
import { getOcrErrorMessage, getOcrResponseErrorMessage } from './ocrErrors';

const flattenObject = (obj, prefix = '', res = {}) => {
  if (!obj || typeof obj !== 'object') return res;
  for (const key of Object.keys(obj)) {
    const value = obj[key];
    const newKey = prefix ? `${prefix}_${key}` : key;
    if (value && typeof value === 'object') {
      flattenObject(value, newKey, res);
    } else if (value !== null && value !== undefined && String(value).trim() !== '') {
      res[newKey.toLowerCase()] = String(value).trim();
    }
  }
  return res;
};

const isFieldEmpty = (val) => {
  if (val === null || val === undefined) return true;
  if (Array.isArray(val)) return val.length === 0 || (val.length === 1 && String(val[0]).trim() === '');
  return String(val).trim() === '';
};

/**
 * Merges normalized `ocr/entity_scan` payload into a React entity form without
 * clobbering already-entered non-empty user fields.
 */
export function mergeEntityOcrFields(currentForm, responseData, fieldAliases = {}) {
  const updated = { ...currentForm };
  const normalized = responseData?.normalized && typeof responseData.normalized === 'object' ? responseData.normalized : {};
  const gptData = responseData?.gpt_response?.structured_json || {};
  const combinedFallback = {
    ...flattenObject(responseData?.data || {}),
    ...flattenObject(gptData),
  };
  const fallbackKeys = Object.keys(combinedFallback);
  let matchCount = 0;

  const findFallbackValue = (synonyms) => {
    const key = fallbackKeys.find((k) =>
      synonyms.some((s) => {
        const sLower = s.toLowerCase();
        return k === sLower || k === `gpt_${sLower}` || k.includes(sLower);
      })
    );
    return key ? combinedFallback[key] : '';
  };

  Object.keys(updated).forEach((field) => {
    if (!isFieldEmpty(updated[field])) return;
    let val = normalized[field];
    if (!val && Array.isArray(fieldAliases[field])) {
      for (const alias of fieldAliases[field]) {
        if (normalized[alias]) {
          val = normalized[alias];
          break;
        }
      }
    }
    if (!val) {
      val = findFallbackValue([field, ...(fieldAliases[field] || [])]);
    }
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      updated[field] = String(val).trim();
      matchCount += 1;
    }
  });

  return { updated, matchCount };
}

/**
 * Calls POST ocr/entity_scan for `driver`, `truck`, or `trailer` documents.
 */
export async function scanEntityDocument(file, moduleType, prompt = '') {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('module_type', moduleType);
  if (prompt) {
    formData.append('prompt', prompt);
  }
  try {
    const response = await axios.post(`${BASE_URL}ocr/entity_scan`, formData, {
      withCredentials: true,
    });
    if (!response?.data?.success && response?.data?.status !== true) {
      throw new Error(getOcrResponseErrorMessage(response));
    }
    return response.data;
  } catch (error) {
    throw new Error(getOcrErrorMessage(error, `Could not process ${moduleType} document OCR.`));
  }
}
