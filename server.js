const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  // Decode URL to handle spaces or special characters in folder names
  let decodedUrl = decodeURIComponent(req.url);
  
  // Default routing
  let relativePath = decodedUrl === '/' || decodedUrl === '/index.html' 
    ? './antarmuka/index.html' 
    : '.' + decodedUrl;
  
  let filePath = path.resolve(relativePath);
  const workspaceRoot = path.resolve('.');
  
  // Prevent directory traversal
  if (!filePath.startsWith(workspaceRoot)) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'text/plain');
    res.end('Forbidden');
    return;
  }
  
  fs.stat(filePath, (err, stats) => {
    if (err) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain');
      res.end('File Not Found');
      return;
    }
    
    if (stats.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
    
    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'text/plain');
        res.end('Internal Server Error');
        return;
      }
      
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      
      res.statusCode = 200;
      res.setHeader('Content-Type', contentType);
      res.end(content);
    });
  });
});

server.listen(PORT, () => {
  console.log(`================================================================`);
  console.log(`  CrowdChain Web Server successfully running!`);
  console.log(`  Access the DApp in your browser at:`);
  console.log(`  👉 http://localhost:${PORT}/antarmuka/index.html`);
  console.log(`================================================================`);
});
