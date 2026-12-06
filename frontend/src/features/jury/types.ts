export interface JurorUser {
  public_id: string
  name: string
  email: string
}

export interface JurorCategory {
  public_id: string
  name: string
}

export interface Juror {
  public_id: string
  user: JurorUser
  categories: JurorCategory[]
}

export interface JurorList {
  items: Juror[]
}
