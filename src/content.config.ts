import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const programas = defineCollection({
  loader: file('src/content/programas.json'),
  schema: ({ image }) =>
    z
      .object({
        nombre: z.string().min(1),
        cartel: image(),
        descripcion: z.string().min(1),
        dias: z.array(z.number().int().min(0).max(6)).min(1),
        inicio: hora,
        fin: hora,
      })
      .refine((p) => p.inicio !== p.fin, 'Indica la duración del programa'),
});
const equipo = defineCollection({
  loader: file('src/content/equipo.json'),
  schema: ({ image }) =>
    z.object({
      nombre: z.string().min(1),
      foto: image(),
      rotulo: z.boolean().optional(),
      bio: z.string().min(1),
    }),
});
const galeria = defineCollection({
  loader: file('src/content/galeria.json'),
  schema: ({ image }) =>
    z.object({
      fotos: z.array(z.object({ foto: image(), descripcion: z.string().min(1) })),
    }),
});

export const collections = { programas, equipo, galeria };
