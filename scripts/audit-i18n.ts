#!/usr/bin/env tsx
/**
 * i18n Audit Script
 * Scans the codebase for translation keys and compares with dictionary files
 */

import { readFileSync, readdirSync, statSync } from 'fs'
import { join } from 'path'

// Color codes for terminal output
const colors = {
    reset: '\x1b[0m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    bold: '\x1b[1m',
}

interface AuditResult {
    usedKeys: Set<string>
    dictionaryKeys: { [lang: string]: Set<string> }
    missingKeys: { [lang: string]: Set<string> }
    unusedKeys: { [lang: string]: Set<string> }
    hardcodedStrings: Array<{ file: string; line: number; text: string }>
}

const DICTIONARIES_PATH = 'lib/i18n/dictionaries'
const SOURCE_PATHS = ['app', 'components', 'lib']
const LANGUAGES = ['es', 'en', 'fr', 'ru']

// Extract nested keys from dictionary object
function extractKeysFromObject(obj: any, prefix = ''): Set<string> {
    const keys = new Set<string>()

    for (const [key, value] of Object.entries(obj)) {
        const fullKey = prefix ? `${prefix}.${key}` : key

        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
            // Recursively extract keys from nested objects
            const nestedKeys = extractKeysFromObject(value, fullKey)
            nestedKeys.forEach(k => keys.add(k))
        } else {
            keys.add(fullKey)
        }
    }

    return keys
}

// Load dictionary file and extract all keys
function loadDictionaryKeys(lang: string): Set<string> {
    try {
        const filePath = join(process.cwd(), DICTIONARIES_PATH, `${lang}.ts`)
        const content = readFileSync(filePath, 'utf-8')

        // Remove export statement and extract object
        const objMatch = content.match(/export const \w+ = ({[\s\S]*})\s*$/m)
        if (!objMatch) {
            console.warn(`${colors.yellow}⚠ Could not parse ${lang}.ts${colors.reset}`)
            return new Set()
        }

        // Use eval to parse the object (safe because it's our own code)
        const dictObj = eval(`(${objMatch[1]})`)
        return extractKeysFromObject(dictObj)
    } catch (error) {
        console.error(`${colors.red}✗ Error loading ${lang}.ts: ${error}${colors.reset}`)
        return new Set()
    }
}

// Find all t('key') calls in a file
function extractTranslationKeys(filePath: string): Set<string> {
    const keys = new Set<string>()

    try {
        const content = readFileSync(filePath, 'utf-8')

        // Match t('key'), t("key"), and t(`key`)
        const regex = /\bt\s*\(\s*['"`]([^'"`]+)['"`]\s*(?:as\s+any)?\s*\)/g
        let match

        while ((match = regex.exec(content)) !== null) {
            keys.add(match[1])
        }
    } catch (error) {
        // Skip files that can't be read
    }

    return keys
}

// Find hardcoded Spanish strings
function findHardcodedStrings(filePath: string): Array<{ line: number; text: string }> {
    const hardcoded: Array<{ line: number; text: string }> = []

    try {
        const content = readFileSync(filePath, 'utf-8')
        const lines = content.split('\n')

        // Pattern for Spanish text in JSX (very basic)
        const spanishPattern = /['"]([ÁÉÍÓÚÑ][a-záéíóúñ]{3,}|[a-záéíóúñ]+\s+[a-záéíóúñ]+)['"]/

        lines.forEach((line, index) => {
            // Skip comments and imports
            if (line.trim().startsWith('//') || line.trim().startsWith('import')) return
            if (line.includes('t(')) return // Already using i18n

            const match = line.match(spanishPattern)
            if (match) {
                hardcoded.push({
                    line: index + 1,
                    text: match[1]
                })
            }
        })
    } catch (error) {
        // Skip files that can't be read
    }

    return hardcoded
}

// Recursively scan directory for .tsx and .ts files
function scanDirectory(dir: string, allFiles: string[] = []): string[] {
    try {
        const files = readdirSync(dir)

        for (const file of files) {
            const filePath = join(dir, file)
            const stat = statSync(filePath)

            if (stat.isDirectory()) {
                // Skip node_modules, .next, etc.
                if (!file.startsWith('.') && file !== 'node_modules') {
                    scanDirectory(filePath, allFiles)
                }
            } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
                allFiles.push(filePath)
            }
        }
    } catch (error) {
        // Skip directories we can't read
    }

    return allFiles
}

// Main audit function
function auditI18n(): AuditResult {
    console.log(`${colors.cyan}${colors.bold}🔍 Starting i18n Audit...${colors.reset}\n`)

    const result: AuditResult = {
        usedKeys: new Set(),
        dictionaryKeys: {},
        missingKeys: {},
        unusedKeys: {},
        hardcodedStrings: []
    }

    // 1. Load all dictionary keys
    console.log(`${colors.blue}📚 Loading dictionaries...${colors.reset}`)
    for (const lang of LANGUAGES) {
        result.dictionaryKeys[lang] = loadDictionaryKeys(lang)
        console.log(`  ${lang}.ts: ${result.dictionaryKeys[lang].size} keys`)
    }

    // 2. Scan source files
    console.log(`\n${colors.blue}🔎 Scanning source files...${colors.reset}`)
    let totalFiles = 0

    for (const sourcePath of SOURCE_PATHS) {
        const fullPath = join(process.cwd(), sourcePath)
        const files = scanDirectory(fullPath)
        totalFiles += files.length

        for (const file of files) {
            // Extract translation keys
            const keys = extractTranslationKeys(file)
            keys.forEach(key => result.usedKeys.add(key))

            // Find hardcoded strings
            const hardcoded = findHardcodedStrings(file)
            hardcoded.forEach(h => {
                result.hardcodedStrings.push({
                    file: file.replace(process.cwd(), ''),
                    line: h.line,
                    text: h.text
                })
            })
        }
    }

    console.log(`  Scanned ${totalFiles} files`)
    console.log(`  Found ${result.usedKeys.size} unique translation keys`)

    // 3. Find missing and unused keys
    console.log(`\n${colors.blue}🔬 Analyzing coverage...${colors.reset}`)
    for (const lang of LANGUAGES) {
        result.missingKeys[lang] = new Set()
        result.unusedKeys[lang] = new Set()

        // Missing: used in code but not in dictionary
        result.usedKeys.forEach(key => {
            if (!result.dictionaryKeys[lang].has(key)) {
                result.missingKeys[lang].add(key)
            }
        })

        // Unused: in dictionary but not used in code
        result.dictionaryKeys[lang].forEach(key => {
            if (!result.usedKeys.has(key)) {
                result.unusedKeys[lang].add(key)
            }
        })
    }

    return result
}

// Display audit results
function displayResults(result: AuditResult) {
    console.log(`\n${colors.bold}${'='.repeat(60)}${colors.reset}`)
    console.log(`${colors.cyan}${colors.bold}📊 AUDIT RESULTS${colors.reset}`)
    console.log(`${colors.bold}${'='.repeat(60)}${colors.reset}\n`)

    // Coverage summary
    console.log(`${colors.bold}Coverage by Language:${colors.reset}`)
    for (const lang of LANGUAGES) {
        const total = result.usedKeys.size
        const missing = result.missingKeys[lang].size
        const coverage = total > 0 ? ((total - missing) / total * 100).toFixed(1) : 100
        const color = coverage === '100.0' ? colors.green : coverage > '80' ? colors.yellow : colors.red

        console.log(`  ${lang.toUpperCase()}: ${color}${coverage}%${colors.reset} (${total - missing}/${total} keys)`)
    }

    // Missing keys per language
    console.log(`\n${colors.bold}Missing Keys:${colors.reset}`)
    for (const lang of LANGUAGES) {
        if (result.missingKeys[lang].size > 0) {
            console.log(`\n  ${colors.red}${lang}.ts - ${result.missingKeys[lang].size} missing:${colors.reset}`)
            Array.from(result.missingKeys[lang]).slice(0, 10).forEach(key => {
                console.log(`    - ${key}`)
            })
            if (result.missingKeys[lang].size > 10) {
                console.log(`    ... and ${result.missingKeys[lang].size - 10} more`)
            }
        } else {
            console.log(`  ${colors.green}✓ ${lang}.ts - Complete!${colors.reset}`)
        }
    }

    // Unused keys (potential dead code)
    const totalUnused = Object.values(result.unusedKeys).reduce((sum, set) => sum + set.size, 0)
    if (totalUnused > 0) {
        console.log(`\n${colors.bold}Unused Keys (potential dead code):${colors.reset}`)
        for (const lang of LANGUAGES) {
            if (result.unusedKeys[lang].size > 0) {
                console.log(`  ${colors.yellow}${lang}.ts: ${result.unusedKeys[lang].size} unused${colors.reset}`)
            }
        }
    }

    // Hardcoded strings
    if (result.hardcodedStrings.length > 0) {
        console.log(`\n${colors.bold}Potential Hardcoded Strings:${colors.reset}`)
        console.log(`  ${colors.yellow}Found ${result.hardcodedStrings.length} instances${colors.reset}`)
        result.hardcodedStrings.slice(0, 5).forEach(h => {
            console.log(`    ${h.file}:${h.line} - "${h.text}"`)
        })
        if (result.hardcodedStrings.length > 5) {
            console.log(`    ... and ${result.hardcodedStrings.length - 5} more`)
        }
    }

    console.log(`\n${colors.bold}${'='.repeat(60)}${colors.reset}`)

    // Summary
    const allComplete = LANGUAGES.every(lang => result.missingKeys[lang].size === 0)
    if (allComplete) {
        console.log(`${colors.green}${colors.bold}✓ All languages are complete!${colors.reset}`)
    } else {
        console.log(`${colors.yellow}${colors.bold}⚠ Translation work needed${colors.reset}`)
    }

    console.log(`${colors.bold}${'='.repeat(60)}${colors.reset}\n`)
}

// Run the audit
const result = auditI18n()
displayResults(result)

// Exit with error code if translations are incomplete
const hasIssues = Object.values(result.missingKeys).some(set => set.size > 0)
process.exit(hasIssues ? 1 : 0)
