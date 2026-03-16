import type { Content, User } from "@prisma/client"

export type ContentAuthor = Pick<
  User,
  "id" | "firstName" | "lastName" | "email"
>

export type ContentWithAuthor = Content & {
  author: ContentAuthor
  _count: {
    readReceipts: number
  }
}

export type ContentRow = ContentWithAuthor
