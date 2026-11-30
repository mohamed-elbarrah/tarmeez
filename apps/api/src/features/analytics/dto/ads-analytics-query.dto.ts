import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  Validate,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
  type ValidationArguments,
} from 'class-validator';

export const analyticsPlatforms = [
  'ALL',
  'META',
  'GOOGLE',
  'TIKTOK',
  'SNAPCHAT',
] as const;
export const analyticsGoals = [
  'ALL',
  'SALES',
  'LEADS',
  'TRAFFIC',
  'AWARENESS',
  'ENGAGEMENT',
  'APP_PROMOTION',
  'UNKNOWN',
] as const;

@ValidatorConstraint({ name: 'adsDateRange', async: false })
class AdsDateRangeConstraint implements ValidatorConstraintInterface {
  validate(to: unknown, args: ValidationArguments): boolean {
    const from = (args.object as AdsAnalyticsQueryDto).from;
    if (
      typeof from !== 'string' ||
      typeof to !== 'string' ||
      !isDateOnly(from) ||
      !isDateOnly(to)
    )
      return false;
    const first = Date.parse(`${from}T00:00:00.000Z`);
    const last = Date.parse(`${to}T00:00:00.000Z`);
    const days = (last - first) / 86_400_000 + 1;
    return days > 0 && days <= 90;
  }

  defaultMessage(): string {
    return 'from and to must be an inclusive range of at most 90 days';
  }
}

export class AdsAnalyticsQueryDto {
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @Validate(AdsDateRangeConstraint)
  to!: string;

  @IsOptional()
  @IsIn(analyticsPlatforms)
  platform: (typeof analyticsPlatforms)[number] = 'ALL';

  @IsOptional()
  @IsString()
  @IsIn(analyticsGoals)
  goal: (typeof analyticsGoals)[number] = 'ALL';

  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z0-9_-]{1,100}$/)
  accountId?: string;
}

function isDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(timestamp) &&
    new Date(timestamp).toISOString().slice(0, 10) === value
  );
}
