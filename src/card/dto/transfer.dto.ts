import { IsNumber, IsPositive, Max } from 'class-validator';

export class TransferDto {
    @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
    @IsPositive()
    @Max(1000000)
    balance: number;
}
