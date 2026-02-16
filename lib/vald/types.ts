export interface VALDAuthResponse {
    access_token: string;
    expires_in: number;
    token_type: string;
}

export interface VALDTestResponse {
    tests: VALDTestData[];
    totalCount?: number;
}

export interface VALDTestData {
    id: string;
    athleteId: string;
    profileId?: string;
    profile_id?: string;
    testDateUtc: string;
    testType: string;
    testTypeName: string;
    movementName?: string;
    modifiedDateUtc?: string;
    UpdatedUtc?: string;
    CreatedUtc?: string;
    device?: string;
    // ForceFrame specific
    outerLeftMaxForce?: number;
    outerRightMaxForce?: number;
    innerLeftMaxForce?: number;
    innerRightMaxForce?: number;
    // ForceDecks specific
    leftMaxForce?: number;
    rightMaxForce?: number;
    asymmetry?: number;
    testCategory?: string | number;
    // Common
    testPositionName?: string;
    direction?: string;
}
