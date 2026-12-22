import { hasBlockedLink } from './invite-links.js';

export const isSpam = (message: string): boolean =>
  hasBlockedLink(message) || /\b\d{7,15}\b/.test(message);

export const generateMathChallenge = () => {
  const num1 = Math.floor(Math.random() * 10) + 1;
  const num2 = Math.floor(Math.random() * 10) + 1;
  return {
    question: `What is ${num1} + ${num2}?`,
    answer: (num1 + num2).toString()
  };
};

export class RateLimiter {
  private timestamps: number[] = [];
  private limit: number;
  private timeWindow: number;

  constructor(limit = 4, timeWindow = 5000) {
    this.limit = limit; // Messages
    this.timeWindow = timeWindow; // Milliseconds
  }

  public checkLimit(): boolean {
    const now = Date.now();
    this.timestamps = this.timestamps.filter(ts => now - ts < this.timeWindow);
    
    if (this.timestamps.length >= this.limit) {
      return false; // Rate limit exceeded (Spam)
    }

    this.timestamps.push(now);
    return true;
  }
}
