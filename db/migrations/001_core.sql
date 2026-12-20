CREATE DATABASE IF NOT EXISTS nio
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE nio;

CREATE TABLE tenants (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_tenants_id (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE clients (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    tenant_id BIGINT NOT NULL,
    name VARCHAR(160) NOT NULL,
    email VARCHAR(160),
    vat_id VARCHAR(32),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_clients_tenant_id (tenant_id, id),
    KEY idx_clients_tenant (tenant_id),
    CONSTRAINT fk_clients_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE quotes (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    tenant_id BIGINT NOT NULL,
    client_id BIGINT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'draft',
    total_cents BIGINT NOT NULL DEFAULT 0,
    vat_bps INT NOT NULL DEFAULT 2200,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_quotes_tenant_id (tenant_id, id),
    KEY idx_quotes_tenant_status (tenant_id, status, created_at),
    CONSTRAINT fk_quotes_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants (id),
    CONSTRAINT fk_quotes_client
        FOREIGN KEY (tenant_id, client_id) REFERENCES clients (tenant_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE projects (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    tenant_id BIGINT NOT NULL,
    client_id BIGINT NOT NULL,
    quote_id BIGINT,
    name VARCHAR(160) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_projects_tenant_id (tenant_id, id),
    CONSTRAINT fk_projects_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants (id),
    CONSTRAINT fk_projects_client
        FOREIGN KEY (tenant_id, client_id) REFERENCES clients (tenant_id, id),
    CONSTRAINT fk_projects_quote
        FOREIGN KEY (tenant_id, quote_id) REFERENCES quotes (tenant_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE tasks (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    tenant_id BIGINT NOT NULL,
    project_id BIGINT NOT NULL,
    title VARCHAR(200) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'todo',
    due_date DATE,
    CONSTRAINT fk_tasks_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants (id),
    CONSTRAINT fk_tasks_project
        FOREIGN KEY (tenant_id, project_id) REFERENCES projects (tenant_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE invoices (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    tenant_id BIGINT NOT NULL,
    client_id BIGINT NOT NULL,
    project_id BIGINT,
    status VARCHAR(24) NOT NULL DEFAULT 'draft',
    total_cents BIGINT NOT NULL DEFAULT 0,
    vat_bps INT NOT NULL DEFAULT 2200,
    issued_at DATE,
    due_at DATE,
    UNIQUE KEY uq_invoices_tenant_id (tenant_id, id),
    KEY idx_invoices_tenant_status (tenant_id, status, due_at),
    CONSTRAINT fk_invoices_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants (id),
    CONSTRAINT fk_invoices_client
        FOREIGN KEY (tenant_id, client_id) REFERENCES clients (tenant_id, id),
    CONSTRAINT fk_invoices_project
        FOREIGN KEY (tenant_id, project_id) REFERENCES projects (tenant_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE payments (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    tenant_id BIGINT NOT NULL,
    invoice_id BIGINT NOT NULL,
    amount_cents BIGINT NOT NULL,
    paid_at DATE NOT NULL,
    CONSTRAINT fk_payments_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants (id),
    CONSTRAINT fk_payments_invoice
        FOREIGN KEY (tenant_id, invoice_id) REFERENCES invoices (tenant_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
