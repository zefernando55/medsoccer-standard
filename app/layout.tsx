import type { Metadata } from "next";
import { Open_Sans } from "next/font/google";
import "./globals.css";
import { AlertProvider } from "@/components/AlertProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { I18nProvider } from "@/lib/i18n/I18nContext";

const fontSans = Open_Sans({ subsets: ["latin"] });

export const metadata: Metadata = {
    title: "MedSoccer Pro - Gestión de Lesiones",
    description: "Plataforma profesional para la gestión médica y rendimiento en el fútbol",
    manifest: "/manifest.json",
    themeColor: "#0055FF",
    viewport: {
        width: "device-width",
        initialScale: 1,
        maximumScale: 1,
    },
    appleWebApp: {
        capable: true,
        statusBarStyle: "default",
        title: "MedSoccer",
    },
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="es" suppressHydrationWarning>
            <head>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
            </head>
            <body className={fontSans.className}>
                <ThemeProvider
                    attribute="class"
                    defaultTheme="system"
                    enableSystem
                    disableTransitionOnChange
                >
                    <I18nProvider>
                        <AlertProvider>{children}</AlertProvider>
                    </I18nProvider>
                </ThemeProvider>
            </body>
        </html>
    );
}
