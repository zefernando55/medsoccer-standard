const fs = require('fs');
const path = require('path');

const targetDir = path.join(__dirname, '../../Web medsoccer Pro');
const files = ['index.html', 'aviso-legal.html', 'politica-privacidad.html', 'cookies.html'];

// Extracts pure text while ignoring html tags
function extractText(str) {
    let matches = [];
    const walk = (node) => {
        // Very basic extraction, just finding text between tags or in attributes
    }
}
