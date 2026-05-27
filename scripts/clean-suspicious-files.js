#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

console.log('🧹 Limpiando Archivos Sospechosos');
console.log('=================================\n');

// Función para verificar si un archivo es PDF
function isPDFFile(filePath) {
  try {
    const buffer = fs.readFileSync(filePath, { start: 0, end: 3 });
    // Verificar firma PDF (%PDF)
    return buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46;
  } catch (error) {
    return false;
  }
}

// Función para limpiar archivos sospechosos
function cleanSuspiciousFiles() {
  const uploadsDir = path.join(__dirname, '..', 'uploads');
  const allowedExtensions = ['.pdf'];
  const suspiciousFiles = [];
  const cleanedFiles = [];
  const deletedFiles = [];

  // Escanear directorio uploads
  function scanDirectory(dir) {
    const files = fs.readdirSync(dir);
    
    files.forEach(file => {
      const filePath = path.join(dir, file);
      const stat = fs.statSync(filePath);
      
      if (stat.isDirectory()) {
        // Saltar directorios
        return;
      }
      
      const ext = path.extname(file).toLowerCase();
      const isAllowedExt = allowedExtensions.includes(ext);
      const isSystemFile = file.startsWith('.');
      
      if (!isAllowedExt && !isSystemFile) {
        suspiciousFiles.push({
          name: file,
          path: filePath,
          size: stat.size,
          modified: stat.mtime
        });
      }
    });
  }

  try {
    scanDirectory(uploadsDir);
    
    console.log(`📊 Archivos sospechosos encontrados: ${suspiciousFiles.length}\n`);
    
    if (suspiciousFiles.length === 0) {
      console.log('✅ No hay archivos sospechosos que limpiar');
      return;
    }

    // Procesar cada archivo sospechoso
    suspiciousFiles.forEach(file => {
      console.log(`🔍 Analizando: ${file.name}`);
      console.log(`   Tamaño: ${file.size} bytes`);
      console.log(`   Modificado: ${file.modified.toLocaleString()}`);
      
      if (isPDFFile(file.path)) {
        // Es un PDF, renombrarlo
        const newName = file.name + '.pdf';
        const newPath = path.join(path.dirname(file.path), newName);
        
        try {
          fs.renameSync(file.path, newPath);
          cleanedFiles.push({
            original: file.name,
            new: newName,
            action: 'renombrado'
          });
          console.log(`   ✅ Renombrado a: ${newName}`);
        } catch (error) {
          console.log(`   ❌ Error renombrando: ${error.message}`);
        }
      } else {
        // No es un PDF, eliminarlo
        try {
          fs.unlinkSync(file.path);
          deletedFiles.push({
            name: file.name,
            action: 'eliminado'
          });
          console.log(`   🗑️  Eliminado (no es PDF)`);
        } catch (error) {
          console.log(`   ❌ Error eliminando: ${error.message}`);
        }
      }
      console.log('');
    });

    // Resumen
    console.log('📋 Resumen de la limpieza:');
    console.log('==========================');
    
    if (cleanedFiles.length > 0) {
      console.log(`\n✅ Archivos renombrados (${cleanedFiles.length}):`);
      cleanedFiles.forEach(file => {
        console.log(`   ${file.original} → ${file.new}`);
      });
    }
    
    if (deletedFiles.length > 0) {
      console.log(`\n🗑️  Archivos eliminados (${deletedFiles.length}):`);
      deletedFiles.forEach(file => {
        console.log(`   ${file.name}`);
      });
    }
    
    if (cleanedFiles.length === 0 && deletedFiles.length === 0) {
      console.log('ℹ️  No se realizaron cambios');
    }

    // Verificar si quedan archivos sospechosos
    const remainingSuspicious = [];
    function checkRemaining(dir) {
      const files = fs.readdirSync(dir);
      files.forEach(file => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat.isFile()) {
          const ext = path.extname(file).toLowerCase();
          const isAllowedExt = allowedExtensions.includes(ext);
          const isSystemFile = file.startsWith('.');
          if (!isAllowedExt && !isSystemFile) {
            remainingSuspicious.push(file);
          }
        }
      });
    }
    
    checkRemaining(uploadsDir);
    
    if (remainingSuspicious.length > 0) {
      console.log(`\n⚠️  Archivos sospechosos restantes (${remainingSuspicious.length}):`);
      remainingSuspicious.forEach(file => {
        console.log(`   ${file}`);
      });
    } else {
      console.log('\n✅ ¡Todos los archivos sospechosos han sido limpiados!');
    }

  } catch (error) {
    console.error('❌ Error durante la limpieza:', error.message);
  }
}

// Función para crear backup antes de limpiar
function createBackup() {
  const uploadsDir = path.join(__dirname, '..', 'uploads');
  const backupDir = path.join(__dirname, '..', 'backups', 'uploads-cleanup-' + new Date().toISOString().slice(0, 10));
  
  try {
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    
    // Copiar archivos sospechosos a backup
    const suspiciousFiles = [];
    function findSuspicious(dir) {
      const files = fs.readdirSync(dir);
      files.forEach(file => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat.isFile()) {
          const ext = path.extname(file).toLowerCase();
          const isAllowedExt = ['.pdf'].includes(ext);
          const isSystemFile = file.startsWith('.');
          if (!isAllowedExt && !isSystemFile) {
            suspiciousFiles.push({ name: file, path: filePath });
          }
        }
      });
    }
    
    findSuspicious(uploadsDir);
    
    if (suspiciousFiles.length > 0) {
      suspiciousFiles.forEach(file => {
        const backupPath = path.join(backupDir, file.name);
        fs.copyFileSync(file.path, backupPath);
      });
      console.log(`💾 Backup creado en: ${backupDir}`);
      console.log(`   Archivos respaldados: ${suspiciousFiles.length}\n`);
    }
    
    return backupDir;
  } catch (error) {
    console.error('❌ Error creando backup:', error.message);
    return null;
  }
}

// Función principal
function main() {
  console.log('1. Creando backup de seguridad...');
  const backupDir = createBackup();
  
  console.log('2. Limpiando archivos sospechosos...');
  cleanSuspiciousFiles();
  
  console.log('\n🎉 Limpieza completada!');
  if (backupDir) {
    console.log(`💾 Backup disponible en: ${backupDir}`);
  }
}

// Ejecutar si es llamado directamente
if (require.main === module) {
  main();
}

module.exports = { cleanSuspiciousFiles, isPDFFile };






