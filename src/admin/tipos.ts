export type Ficha = {
  titulo: string;
  fecha: string;
  lugar: string;
  descripcion: string;
  video: string;
  publicado: boolean;
  foto1: string | null;
  foto2: string | null;
};
export type Registro = Ficha & { id: string; version: number; fotos: number; cupo: number };
export type Resumen = Omit<Registro, 'foto1' | 'foto2' | 'cupo'>;
export type Nota = {
  tipo: 'agenda' | 'video';
  titulo: string;
  inicio: string | null;
  lugar: string | null;
  video: string | null;
  publicado: boolean;
};
export type Entrada = Nota & { id: string; version: number; espacio: number };
export type Base = {
  public: {
    Tables: {
      directorio: { Row: Fila; Insert: never; Update: never; Relationships: [] };
      contacto: { Row: Actual; Insert: never; Update: Contacto; Relationships: [] };
      cartelera: {
        Row: Entrada;
        Insert: Nota;
        Update: Partial<Omit<Nota, 'tipo'>>;
        Relationships: [];
      };
      coberturas: { Row: Registro; Insert: Ficha; Update: Partial<Ficha>; Relationships: [] };
    };
    Views: Record<never, never>;
    Functions: {
      uso_fotos: { Args: Record<never, never>; Returns: number };
      activacion_pendiente: { Args: Record<never, never>; Returns: boolean };
      es_editor: { Args: Record<never, never>; Returns: boolean };
      exigir_segundo_factor: { Args: Record<never, never>; Returns: boolean };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

export type Clase = 'programa' | 'persona' | 'patrocinador';
export type Perfil = {
  clase: Clase;
  nombre: string;
  descripcion: string;
  publicado: boolean;
  dias: number[];
  inicio: string | null;
  fin: string | null;
  enlace: string | null;
  foto1: string | null;
};
export type Fila = Perfil & { id: string; version: number; origen: string | null; espacio: number };
export type Contacto = {
  telefono: string;
  whatsapp: string;
  correo: string;
  youtube: string;
  instagram: string | null;
  facebook: string | null;
  tiktok: string | null;
  twitch: string | null;
};
export type Actual = Contacto & { version: number; id: boolean };
