import { IsIn, IsString } from 'class-validator';
import { supportedCurrencies } from '../../../common/currencies.js';

export class UpdateMerchantSettingsDto {
  @IsString()
  @IsIn(supportedCurrencies)
  reportingCurrency!: (typeof supportedCurrencies)[number];
}
