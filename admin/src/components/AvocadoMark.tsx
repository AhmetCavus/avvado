/** The avvado avocado: its orange stone carries the four-point star of ellma and assma. */
export function AvocadoMark({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <path
        fill="var(--avocado-skin)"
        d="M32 11c-8.4 0-12.6 6.2-14.6 13.2C15.6 30.6 11 34.6 11 43c0 10.9 9.2 18.5 21 18.5S53 53.9 53 43c0-8.4-4.6-12.4-6.4-18.8C44.6 17.2 40.4 11 32 11Z"
      />
      <path
        fill="#dcea9c"
        d="M32 15.2c-6 0-9 4.7-10.6 10.2-2 7-6.2 10.3-6.2 17.5 0 8.4 7.3 14.4 16.8 14.4s16.8-6 16.8-14.4c0-7.2-4.2-10.5-6.2-17.5C41 19.9 38 15.2 32 15.2Z"
      />
      <circle cx="32" cy="43.5" r="11.8" fill="#e8772e" />
      <path
        fill="#fff"
        d="M32 35.8c.63 4.9 2.8 7.07 7.7 7.7-4.9.63-7.07 2.8-7.7 7.7-.63-4.9-2.8-7.07-7.7-7.7 4.9-.63 7.07-2.8 7.7-7.7Z"
      />
      <path fill="#5f9a3c" d="M31 11C28.6 5.8 24 3.4 18.4 3.9c1.3 5.3 6.6 8.5 12.6 7.1Z" />
      <path
        fill="none"
        stroke="#805329"
        strokeWidth="3.65"
        strokeLinecap="round"
        d="M31.8 13c.05-3.8 2-7.2 4.8-9.7"
      />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <AvocadoMark size={30} />
      avvado
    </span>
  );
}
