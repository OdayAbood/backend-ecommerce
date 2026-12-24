import { CanActivate, Injectable, ExecutionContext, UnauthorizedException } from "@nestjs/common";

@Injectable()
export class CheckAuth implements CanActivate{
    canActivate(context: ExecutionContext): boolean {
        const req = context.switchToHttp().getRequest();
        const user = req["user"];
        if(user?.name){
            return true
        }
        // Not logged in (or the user of the token no longer exists): 401, not a silent 403.
        throw new UnauthorizedException("Login required");
    }
}
