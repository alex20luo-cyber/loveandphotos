#!/usr/bin/env node

// Database migration script
const fs = require('fs');
const path = require('path');
const { query } = require('../src/config/database');

async function runMigrations() {
  console.log('🚀 Running database migrations...\n');

  try {
    // Test database connection
    await query('SELECT NOW()');
    console.log('✅ Database connection successful');

    // Read and execute migration files
    const migrationsDir = path.join(__dirname, '..', 'database', 'migrations');
    
    if (!fs.existsSync(migrationsDir)) {
      console.log('❌ Migrations directory not found');
      return;
    }

    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();

    if (migrationFiles.length === 0) {
      console.log('ℹ️  No migration files found');
      return;
    }

    // Create migrations table if it doesn't exist
    await query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) UNIQUE NOT NULL,
        executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    for (const filename of migrationFiles) {
      console.log(`📄 Executing migration: ${filename}`);
      
      // Check if migration already executed
      const existing = await query('SELECT id FROM migrations WHERE filename = $1', [filename]);
      
      if (existing.rows.length > 0) {
        console.log(`⏭️  Skipping ${filename} (already executed)`);
        continue;
      }

      // Read and execute migration
      const migrationPath = path.join(migrationsDir, filename);
      const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
      
      await query(migrationSQL);
      
      // Record migration as executed
      await query('INSERT INTO migrations (filename) VALUES ($1)', [filename]);
      
      console.log(`✅ Migration ${filename} executed successfully`);
    }

    console.log('\n🎉 All migrations completed successfully!');

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  }
}

// Run migrations
runMigrations().catch(console.error);
