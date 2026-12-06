import "./globals.css";

export const metadata = {
  title: "Flex Rates — Real block pay, logged by drivers",
  description:
    "Community-reported Amazon Flex block pay by warehouse. Not affiliated with Amazon.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
