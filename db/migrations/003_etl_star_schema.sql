USE nio;

CREATE TABLE IF NOT EXISTS dim_date (
    date_key INT NOT NULL,
    full_date DATE NOT NULL,
    `year` INT NOT NULL,
    quarter INT NOT NULL,
    `month` INT NOT NULL,
    month_name VARCHAR(20) NOT NULL,
    `day` INT NOT NULL,
    weekday_name VARCHAR(20) NOT NULL,
    PRIMARY KEY (date_key),
    UNIQUE KEY uq_dim_date_full_date (full_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS dim_client (
    client_key BIGINT NOT NULL AUTO_INCREMENT,
    tenant_id BIGINT NOT NULL,
    client_id BIGINT NOT NULL,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) DEFAULT NULL,
    vat_id VARCHAR(50) DEFAULT NULL,
    PRIMARY KEY (client_key),
    UNIQUE KEY uq_dim_client_source (tenant_id, client_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS dim_status (
    status_key BIGINT NOT NULL AUTO_INCREMENT,
    domain VARCHAR(30) NOT NULL,
    status VARCHAR(50) NOT NULL,
    PRIMARY KEY (status_key),
    UNIQUE KEY uq_dim_status (domain, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS fact_quotes (
    fact_quote_key BIGINT NOT NULL AUTO_INCREMENT,
    tenant_id BIGINT NOT NULL,
    quote_id BIGINT NOT NULL,
    client_key BIGINT NOT NULL,
    status_key BIGINT NOT NULL,
    created_date_key INT DEFAULT NULL,
    subtotal_cents BIGINT NOT NULL,
    vat_cents BIGINT NOT NULL,
    total_cents BIGINT NOT NULL,
    PRIMARY KEY (fact_quote_key),
    UNIQUE KEY uq_fact_quotes_source (tenant_id, quote_id),
    KEY fk_fact_quotes_client (client_key),
    KEY fk_fact_quotes_status (status_key),
    KEY fk_fact_quotes_date (created_date_key),
    CONSTRAINT fk_fact_quotes_client FOREIGN KEY (client_key)
        REFERENCES dim_client (client_key),
    CONSTRAINT fk_fact_quotes_date FOREIGN KEY (created_date_key)
        REFERENCES dim_date (date_key),
    CONSTRAINT fk_fact_quotes_status FOREIGN KEY (status_key)
        REFERENCES dim_status (status_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS fact_invoices (
    fact_invoice_key BIGINT NOT NULL AUTO_INCREMENT,
    tenant_id BIGINT NOT NULL,
    invoice_id BIGINT NOT NULL,
    client_key BIGINT NOT NULL,
    status_key BIGINT NOT NULL,
    issued_date_key INT DEFAULT NULL,
    due_date_key INT DEFAULT NULL,
    subtotal_cents BIGINT NOT NULL,
    vat_cents BIGINT NOT NULL,
    total_cents BIGINT NOT NULL,
    PRIMARY KEY (fact_invoice_key),
    UNIQUE KEY uq_fact_invoices_source (tenant_id, invoice_id),
    KEY fk_fact_invoices_client (client_key),
    KEY fk_fact_invoices_status (status_key),
    KEY fk_fact_invoices_issued_date (issued_date_key),
    KEY fk_fact_invoices_due_date (due_date_key),
    CONSTRAINT fk_fact_invoices_client FOREIGN KEY (client_key)
        REFERENCES dim_client (client_key),
    CONSTRAINT fk_fact_invoices_due_date FOREIGN KEY (due_date_key)
        REFERENCES dim_date (date_key),
    CONSTRAINT fk_fact_invoices_issued_date FOREIGN KEY (issued_date_key)
        REFERENCES dim_date (date_key),
    CONSTRAINT fk_fact_invoices_status FOREIGN KEY (status_key)
        REFERENCES dim_status (status_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS etl_runs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    started_at DATETIME NOT NULL,
    finished_at DATETIME DEFAULT NULL,
    status VARCHAR(30) NOT NULL,
    rows_read INT NOT NULL DEFAULT 0,
    rows_loaded INT NOT NULL DEFAULT 0,
    rows_quarantine INT NOT NULL DEFAULT 0,
    rows_duplicates INT NOT NULL DEFAULT 0,
    message VARCHAR(500) DEFAULT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS etl_quarantine (
    id BIGINT NOT NULL AUTO_INCREMENT,
    run_id BIGINT NOT NULL,
    source_table VARCHAR(100) NOT NULL,
    source_id VARCHAR(100) DEFAULT NULL,
    reason VARCHAR(500) NOT NULL,
    payload JSON DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY fk_etl_quarantine_run (run_id),
    CONSTRAINT fk_etl_quarantine_run FOREIGN KEY (run_id)
        REFERENCES etl_runs (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
