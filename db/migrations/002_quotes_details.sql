USE nio;

SET @migration_sql = IF(
    EXISTS(
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = DATABASE()
          AND table_name = 'quotes'
    ),
    'SELECT 1',
    'CREATE TABLE quotes (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        tenant_id BIGINT NOT NULL,
        client_id BIGINT NOT NULL,
        title VARCHAR(200) NOT NULL DEFAULT ''Preventivo'',
        description TEXT,
        status VARCHAR(24) NOT NULL DEFAULT ''bozza'',
        subtotal_cents BIGINT NOT NULL DEFAULT 0,
        vat_bps INT NOT NULL DEFAULT 2200,
        vat_cents BIGINT NOT NULL DEFAULT 0,
        total_cents BIGINT NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_quotes_tenant_id (tenant_id, id),
        KEY idx_quotes_tenant_status (tenant_id, status, created_at),
        CONSTRAINT fk_quotes_tenant
            FOREIGN KEY (tenant_id) REFERENCES tenants (id),
        CONSTRAINT fk_quotes_client
            FOREIGN KEY (tenant_id, client_id) REFERENCES clients (tenant_id, id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
);
PREPARE create_quotes_table FROM @migration_sql;
EXECUTE create_quotes_table;
DEALLOCATE PREPARE create_quotes_table;

SET @migration_sql = IF(
    EXISTS(
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'quotes'
          AND column_name = 'title'
    ),
    'SELECT 1',
    'ALTER TABLE quotes ADD COLUMN title VARCHAR(200) NOT NULL DEFAULT ''Preventivo'''
);
PREPARE add_quote_column FROM @migration_sql;
EXECUTE add_quote_column;
DEALLOCATE PREPARE add_quote_column;

SET @migration_sql = IF(
    EXISTS(
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'quotes'
          AND column_name = 'description'
    ),
    'SELECT 1',
    'ALTER TABLE quotes ADD COLUMN description TEXT NULL'
);
PREPARE add_quote_column FROM @migration_sql;
EXECUTE add_quote_column;
DEALLOCATE PREPARE add_quote_column;

SET @migration_sql = IF(
    EXISTS(
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'quotes'
          AND column_name = 'subtotal_cents'
    ),
    'SELECT 1',
    'ALTER TABLE quotes ADD COLUMN subtotal_cents BIGINT NOT NULL DEFAULT 0'
);
PREPARE add_quote_column FROM @migration_sql;
EXECUTE add_quote_column;
DEALLOCATE PREPARE add_quote_column;

SET @migration_sql = IF(
    EXISTS(
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'quotes'
          AND column_name = 'vat_cents'
    ),
    'SELECT 1',
    'ALTER TABLE quotes ADD COLUMN vat_cents BIGINT NOT NULL DEFAULT 0'
);
PREPARE add_quote_column FROM @migration_sql;
EXECUTE add_quote_column;
DEALLOCATE PREPARE add_quote_column;
