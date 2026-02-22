// Storage Manager - localStorage wrapper with error handling

export interface LeaderboardEntry {
  username: string;
  score: number;
  surviveTime: number;
  level: number;
  kills: number;
  timestamp: string;
}

export interface ScoreStats {
  timeSurvived: number;
  finalLevel: number;
  totalKills: number;
  augmentCounts: {
    silver: number;
    gold: number;
    platinum: number;
  };
}

class StorageManager {
  private static instance: StorageManager;
  private readonly LEADERBOARD_KEY = 'chowol_leaderboard';
  private readonly MAX_ENTRIES = 10;

  private constructor() {}

  static getInstance(): StorageManager {
    if (!StorageManager.instance) {
      StorageManager.instance = new StorageManager();
    }
    return StorageManager.instance;
  }

  /**
   * Save a score to the leaderboard
   * @param score Final calculated score
   * @param stats Session statistics for additional context
   * @returns true if save successful, false otherwise
   */
  saveScore(score: number, stats: ScoreStats): boolean {
    try {
      const leaderboard = this.getLeaderboard();

      const newEntry: LeaderboardEntry = {
        username: 'Player', // TODO: Allow custom username
        score,
        surviveTime: stats.timeSurvived,
        level: stats.finalLevel,
        kills: stats.totalKills,
        timestamp: new Date().toISOString(),
      };

      leaderboard.push(newEntry);

      // Sort by score descending
      leaderboard.sort((a, b) => b.score - a.score);

      // Keep only top entries
      const topEntries = leaderboard.slice(0, this.MAX_ENTRIES);

      localStorage.setItem(this.LEADERBOARD_KEY, JSON.stringify(topEntries));
      return true;
    } catch (error) {
      console.warn('[Storage] Failed to save score:', error);

      // Handle QuotaExceededError by clearing and trying again
      if (error instanceof Error && error.name === 'QuotaExceededError') {
        return this.handleQuotaExceeded(score, stats);
      }

      return false;
    }
  }

  /**
   * Get leaderboard entries (top 10)
   * @returns Array of leaderboard entries, empty array on error
   */
  getLeaderboard(): LeaderboardEntry[] {
    try {
      const data = localStorage.getItem(this.LEADERBOARD_KEY);
      if (data) {
        const parsed = JSON.parse(data) as LeaderboardEntry[];
        // Validate structure
        if (Array.isArray(parsed) && this.validateLeaderboardData(parsed)) {
          return parsed;
        }
        console.warn('[Storage] Invalid leaderboard data, resetting');
        this.clearLeaderboard();
      }
    } catch (error) {
      console.warn('[Storage] Failed to load leaderboard:', error);
    }
    return [];
  }

  /**
   * Clear all leaderboard data
   */
  clearLeaderboard(): void {
    try {
      localStorage.removeItem(this.LEADERBOARD_KEY);
    } catch (error) {
      console.warn('[Storage] Failed to clear leaderboard:', error);
    }
  }

  /**
   * Check if localStorage is available
   */
  isAvailable(): boolean {
    try {
      const test = '__storage_test__';
      localStorage.setItem(test, test);
      localStorage.removeItem(test);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Handle quota exceeded error by clearing and saving only current score
   */
  private handleQuotaExceeded(score: number, stats: ScoreStats): boolean {
    try {
      this.clearLeaderboard();

      const newEntry: LeaderboardEntry = {
        username: 'Player',
        score,
        surviveTime: stats.timeSurvived,
        level: stats.finalLevel,
        kills: stats.totalKills,
        timestamp: new Date().toISOString(),
      };

      localStorage.setItem(this.LEADERBOARD_KEY, JSON.stringify([newEntry]));
      console.warn('[Storage] Cleared leaderboard due to quota, saved current score only');
      return true;
    } catch {
      console.error('[Storage] Cannot save even after clearing');
      return false;
    }
  }

  /**
   * Validate leaderboard data structure
   */
  private validateLeaderboardData(data: unknown[]): boolean {
    if (data.length === 0) return true;

    const entry = data[0] as Partial<LeaderboardEntry>;
    return (
      typeof entry.score === 'number' &&
      typeof entry.surviveTime === 'number' &&
      typeof entry.username === 'string' &&
      typeof entry.timestamp === 'string'
    );
  }
}

export const storageManager = StorageManager.getInstance();
export default StorageManager;
