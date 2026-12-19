import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const ADMIN_DECISIONS = ['APPROVE', 'REJECT'] as const;
export type AdminDecision = (typeof ADMIN_DECISIONS)[number];

export class DecisionDto {
  @IsIn(ADMIN_DECISIONS)
  decision!: AdminDecision;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  decisionNote?: string;
}
