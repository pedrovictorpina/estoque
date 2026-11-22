export default function IconeSenha({ visivel }: { visivel: boolean }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {visivel ? (
        <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.3 5.4A11 11 0 0 1 12 5c5.5 0 9 5 10 7a14 14 0 0 1-2.5 3.3M6.1 6.1A16 16 0 0 0 2 12c1 2 4.5 7 10 7a11 11 0 0 0 4.8-1.2" />
      ) : (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="2.5" />
        </>
      )}
    </svg>
  )
}
