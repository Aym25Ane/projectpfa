import { z } from "zod"

export const RegisterSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, { message: "First Name must contain at least 2 characters." })
    .max(50, { message: "First Name must contain at most 50 characters." }),
  lastName: z
    .string()
    .trim()
    .min(2, { message: "Last Name must contain at least 2 characters." })
    .max(50, { message: "Last Name must contain at most 50 characters." }),
  storeName: z
    .string()
    .trim()
    .min(3, { message: "Store Name must contain at least 3 characters." })
    .max(50, { message: "Store Name must contain at most 50 characters." })
    .regex(/^[a-zA-Z0-9\s\-_]+$/, {
      message:
        "Store Name can only contain letters, numbers, spaces, hyphens, and underscores.",
    }),
  email: z
    .string()
    .email({ message: "Invalid email address" })
    .toLowerCase()
    .trim(),
  phone: z
    .string()
    .trim()
    .min(8, { message: "Phone number must contain at least 8 characters." })
    .max(20, { message: "Phone number must contain at most 20 characters." }),
  password: z
    .string()
    .min(8, {
      message: "Password must contain at least 8 characters",
    })
    .regex(/(?=.*[a-zA-Z])/, {
      message: "Password must contain at least one letter.",
    })
    .regex(/(?=.*[0-9])/, {
      message: "Password must contain at least one number.",
    }),
})
