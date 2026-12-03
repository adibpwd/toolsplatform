export default function PlaceholderPage({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold mb-2">{title}</h1>
      <p className="text-muted-foreground">{desc}</p>
      <div className="mt-8 rounded-xl border border-dashed p-12 text-center text-muted-foreground text-sm">
        🚧 Coming soon — this tool is in development
      </div>
    </div>
  );
}
