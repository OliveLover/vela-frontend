export interface TutorialStep {
  selector: string
  title: string
  content: string
}

export interface Tutorial {
  id: string
  route_path: string
  title: string
  steps: TutorialStep[]
  updated_at: string
}

export interface TutorialInput {
  route_path: string
  title: string
  steps: TutorialStep[]
}
