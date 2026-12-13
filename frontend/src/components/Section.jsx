export default function Section({ title, children, actions }) {
  return (
    <section className="mx-auto grid w-full max-w-5xl content-start gap-5 px-4 py-6 sm:px-8 sm:py-9">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {actions}
      </header>
      {children}
    </section>
  );
}
