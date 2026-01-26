
module.exports = {
    content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
    presets: [require("nativewind/preset")],
    darkMode: 'media',
    theme: {
        extend: {
            colors: {
                primary: "#0055FF",
                background: "#FFFFFF",
                card: "#F8FAFC",
                text: "#0F172A",
                muted: "#94A3B8",
            },
        },
    },
    plugins: [],
}
