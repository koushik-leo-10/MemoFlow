export interface Note {
  id: string;
  title: string;
  content: string;
  category: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  tags?: string[];
}

export type Category = 'Work' | 'Personal' | 'Ideas' | 'Journal' | 'Creative';
