import { JwtService } from "@nestjs/jwt";
// import { User, UserDocumnet} from "../schemas/userSchema"
import { Injectable, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";

@Injectable()
export class JwtFunction {
    constructor(private jwtService: JwtService) {}

    verifyToken(token: string) {
        // [MARKED FIX]: Catch expired/invalid JWT errors so the app does not crash
        try {
            const data = this.jwtService.verify(token);

            console.log("The data from the check aut mware", data);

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

        console.log(token);

        return token;
    }
}