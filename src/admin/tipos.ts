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
export type Base = {
  public: {
    Tables: {
      coberturas: { Row: Registro; Insert: Ficha; Update: Partial<Ficha>; Relationships: [] };
    };
    Views: Record<never, never>;
    Functions: {
      uso_fotos: { Args: Record<never, never>; Returns: number };
      es_editor: { Args: Record<never, never>; Returns: boolean };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
