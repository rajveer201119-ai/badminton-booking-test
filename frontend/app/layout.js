import "./globals.css";

export const metadata = {
  title: "Badminton Court Booking",
  description: "Reserve a one-hour session on Court 1.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
