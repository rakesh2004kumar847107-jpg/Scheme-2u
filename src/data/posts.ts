import { PostItem } from '../types';

/**
 * Legacy static seed posts were backed up to `.aistudio/cleanup-backup/legacy-data/`
 * and cleared during content cleanup so the Admin Legacy Review & Bulk Import
 * features remain intact without outdated sample records.
 */
export const INITIAL_POSTS: PostItem[] = [];
