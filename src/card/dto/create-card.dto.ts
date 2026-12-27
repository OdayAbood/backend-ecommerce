import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateCardDto {
    @IsString()
    @MinLength(6)
    @MaxLength(64)
    password: string;

    @IsString()
    @MinLength(6)
    @MaxLength(64)
    secretKey: string;

    @Matches(/^\d{4,8}$/, { message: 'pinCard must be 4 to 8 digits' })
    pinCard: string;
}
