export interface Tutorial {
  id: string
  route_path: string
  title: string
  content: string
  updated_at: string
}

export interface TutorialInput {
  route_path: string
  title: string
  content: string
}
