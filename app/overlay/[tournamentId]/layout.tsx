export default function OverlayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="overlay-transparent-root min-w-full min-h-full overflow-hidden bg-transparent select-none no-scrollbar">
      {children}
    </div>
  );
}
