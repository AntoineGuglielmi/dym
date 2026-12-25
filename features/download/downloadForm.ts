import { z } from 'zod'

const validUrl = (value: string) => {
  try {
    const u = new URL(value)
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      [
        'youtube.com',
        'www.youtube.com',
        'm.youtube.com',
        'music.youtube.com',
        'youtu.be',
      ].includes(u.hostname)
    )
  } catch {
    return false
  }
}

export const split = (value: string) => value.split(/\s+/).filter(Boolean)

export const schema = z.object({
  urls: z
    .string()
    .refine(
      (v) =>
        split(v).length > 0 &&
        split(v).length <= 20 &&
        split(v).every(validUrl),
      'Saisis de 1 à 20 liens YouTube valides.',
    ),
  quality: z.enum(['128', '192', '256', '320']),
})

export type Values = z.infer<typeof schema>

