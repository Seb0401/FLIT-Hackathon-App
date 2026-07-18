export function AppFooter() {
  return (
    <footer className="mt-auto border-t border-primary/10 bg-background/50 px-4 py-3">
      <div className="mx-auto flex max-w-[1600px] flex-col items-center justify-between gap-2 text-[11px] text-muted-foreground sm:flex-row">
        <p className="text-center sm:text-left">
          Datos de clima vía Open-Meteo · Precios de referencia MIDAGRI/SIEA · Diagnóstico con IA anclada
        </p>
        <p className="font-medium text-primary/80">Agrónomo Autónomo v1.0.0</p>
        <p className="text-center sm:text-right">Hecho con ❤️ para los agricultores andinos</p>
      </div>
    </footer>
  );
}
