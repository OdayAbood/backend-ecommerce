import { IsNumber, IsPositive, Max } from 'class-validator';

export class CreateFundDto {
    @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
    @IsPositive()
    @Max(1000000)
    fund: number;
}
