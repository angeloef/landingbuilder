/**
 * qa.ts — QAResult builder helpers for scrutiny and user-testing validators.
 *
 * Provides a fluent builder for the canonical validation output shape
 * used by both validators and consumed by the orchestrator.
 */

// ── Types ──────────────────────────────────────────────────────────────────────

export interface AssertionFallada {
  assertion_id: string;
  descripcion: string;
  severidad: "bloqueante" | "alta" | "media" | "baja";
}

export interface QAResult {
  mission_id: string;
  validator: "scrutiny" | "user_testing";
  status: "pass" | "fail";
  modelo: string;
  assertions_falladas: AssertionFallada[];
  issues: string[];
  comandos: Array<{ cmd: string; exit: number }>;
  respeto_procedimientos: boolean;
}

// ── Builder ────────────────────────────────────────────────────────────────────

export class QABuilder {
  private result: QAResult;

  constructor(
    mission_id: string,
    validator: QAResult["validator"],
    modelo = "unknown",
  ) {
    this.result = {
      mission_id,
      validator,
      status: "pass",
      modelo,
      assertions_falladas: [],
      issues: [],
      comandos: [],
      respeto_procedimientos: true,
    };
  }

  /** Register a failed assertion. */
  failAssertion(
    assertion_id: string,
    descripcion: string,
    severidad: AssertionFallada["severidad"] = "media",
  ): this {
    this.result.assertions_falladas.push({ assertion_id, descripcion, severidad });
    this.result.status = "fail";
    return this;
  }

  /** Add an issue (non-assertion problem discovered). */
  addIssue(issue: string): this {
    this.result.issues.push(issue);
    return this;
  }

  /** Record a shell command that was executed. */
  recordCommand(cmd: string, exit: number): this {
    this.result.comandos.push({ cmd, exit });
    return this;
  }

  /** Set whether procedures were respected. */
  setProceduresRespected(val: boolean): this {
    this.result.respeto_procedimientos = val;
    return this;
  }

  /** Override status (e.g. to "pass" even if no assertions failed). */
  setStatus(status: QAResult["status"]): this {
    this.result.status = status;
    return this;
  }

  /** Build and return the final result. */
  build(): QAResult {
    return { ...this.result };
  }
}

/** Shorthand to create a passing result. */
export function pass(
  mission_id: string,
  validator: QAResult["validator"],
  modelo = "unknown",
): QAResult {
  return new QABuilder(mission_id, validator, modelo).build();
}
