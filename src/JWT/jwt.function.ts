import { JwtService } from "@nestjs/jwt";
import { Injectable, UnauthorizedException } from "@nestjs/common";

@Injectable()
export class JwtFunction {
    constructor(private jwtService: JwtService) {}

    verifyToken(token: string) {
        try {
            const data = this.jwtService.verify(token);


            const { id, name } = data;

            if (data) {
                return { success: true, id, name };
            } else return { success: false };
        } catch (error: any) {
            if (error?.name === "TokenExpiredError") {
                throw new UnauthorizedException("Token has expired");
            }
            throw new UnauthorizedException("Invalid token");
        }
    }

    createToken(data: { id: String | any; name: String }) {
        const token = this.jwtService.sign({ ...data });


        return token;
    }
}