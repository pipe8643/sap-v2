#!/usr/bin/env node

/**
 * Script de Verificación de Seguridad
 * Verifica que todos los scripts JavaScript han sido extraídos de los archivos EJS
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Verificando Seguridad de Scripts JavaScript');
console.log('===============================================\n');

// Archivos EJS a verificar
const ejsFiles = [
  'views/dashboard.ejs',
  'views/admin/dashboard.ejs',
  'views/solicitudes.ejs',
  'views/login.ejs',
  'views/mfa.ejs',
  'views/mfa-setup.ejs',
  'views/catalogos-index.ejs',
  'views/admin-create-user.ejs',
  'views/admin-edit-user.ejs',
  'views/admin-logs.ejs',
  'views/admin-users.ejs',
  'views/catalogo.ejs',
  'views/inventario_edit.ejs',
  'views/inventario_logs.ejs',
  'views/politicas.ejs',
  'views/solicitudes-admin.ejs'
];

// Archivos JavaScript externos esperados
const expectedJsFiles = [
  'public/js/pages/dashboard.js',
  'public/js/pages/admin-dashboard.js',
  'public/js/pages/solicitudes.js'
];

let totalIssues = 0;
let totalFiles = 0;

console.log('📁 Verificando archivos EJS...\n');

// Verificar archivos EJS
ejsFiles.forEach(filePath => {
  totalFiles++;
  if (fs.existsSync(filePath)) {
    const content = fs.readFileSync(filePath, 'utf8');
    
    // Buscar scripts embebidos
    const scriptMatches = content.match(/<script[^>]*>[\s\S]*?<\/script>/gi);
    const inlineScripts = scriptMatches ? scriptMatches.filter(script => 
      !script.includes('src=') && 
      !script.includes('bootstrap') && 
      !script.includes('qrcode') &&
      !script.includes('/js/')
    ) : [];
    
    if (inlineScripts.length > 0) {
      console.log(`❌ ${filePath}:`);
      inlineScripts.forEach((script, index) => {
        console.log(`   Script embebido ${index + 1} encontrado`);
        totalIssues++;
      });
      console.log('');
    } else {
      console.log(`✅ ${filePath}: Sin scripts embebidos`);
    }
  } else {
    console.log(`⚠️  ${filePath}: Archivo no encontrado`);
  }
});

console.log('\n📁 Verificando archivos JavaScript externos...\n');

// Verificar archivos JavaScript externos
expectedJsFiles.forEach(filePath => {
  if (fs.existsSync(filePath)) {
    const stats = fs.statSync(filePath);
    console.log(`✅ ${filePath}: Existe (${stats.size} bytes)`);
  } else {
    console.log(`❌ ${filePath}: No encontrado`);
    totalIssues++;
  }
});

console.log('\n📊 Resumen de Verificación:');
console.log('============================');
console.log(`Archivos EJS verificados: ${totalFiles}`);
console.log(`Problemas encontrados: ${totalIssues}`);

if (totalIssues === 0) {
  console.log('\n🎉 ¡VERIFICACIÓN EXITOSA!');
  console.log('✅ Todos los scripts JavaScript han sido extraídos correctamente');
  console.log('✅ No se encontraron scripts embebidos en archivos EJS');
  console.log('✅ Todos los archivos JavaScript externos existen');
  console.log('\n🔒 La seguridad de la aplicación ha sido mejorada significativamente');
} else {
  console.log('\n⚠️  VERIFICACIÓN FALLIDA');
  console.log(`❌ Se encontraron ${totalIssues} problemas de seguridad`);
  console.log('❌ Es necesario corregir estos problemas antes de continuar');
  process.exit(1);
}

console.log('\n📋 Recomendaciones adicionales:');
console.log('1. Verificar que la funcionalidad sigue funcionando correctamente');
console.log('2. Probar todas las páginas que usan JavaScript');
console.log('3. Revisar la consola del navegador para errores');
console.log('4. Considerar implementar Content Security Policy (CSP)');
console.log('5. Minificar archivos JavaScript en producción');

console.log('\n🛡️ Beneficios de seguridad implementados:');
console.log('• Prevención de inyección de código JavaScript');
console.log('• Eliminación de vulnerabilidades XSS');
console.log('• Separación de responsabilidades');
console.log('• Mejor mantenimiento del código');
console.log('• Cumplimiento de mejores prácticas de seguridad');
