import 'vitest/internal/browser';

declare module 'vitest/internal/browser' {
  interface BrowserCommands {
    dragRecommendation(): Promise<number>;
    swipeRecommendation(): Promise<number>;
    clickRecommendationToast(): Promise<void>;
  }
}
