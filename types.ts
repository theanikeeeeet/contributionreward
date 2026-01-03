
export enum ComplexityLevel {
  BEGINNER = 'Beginner',
  INTERMEDIATE = 'Intermediate',
  ADVANCED = 'Advanced',
  EXPERT = 'Expert'
}

export enum ProjectType {
  FRONTEND = 'Frontend',
  BACKEND = 'Backend',
  FULLSTACK = 'Full Stack',
  DEVOPS = 'DevOps / CI-CD'
}

export interface EstimationResult {
  bountyMin: number;
  bountyMax: number;
  timeMin: number;
  timeMax: number;
  confidenceScore: 'High' | 'Medium' | 'Low';
  similarBounties?: string[];
  suggestedTiers?: {
    label: string;
    range: string;
    reason: string;
  }[];
  explanation: string;
}

export interface EstimatorState {
  description: string;
  complexity?: ComplexityLevel;
  projectType?: ProjectType;
}
