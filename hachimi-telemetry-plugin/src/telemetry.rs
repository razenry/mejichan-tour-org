use serde::Serialize;

pub const TELEMETRY_SCHEMA_VERSION: u32 = 1;

#[derive(Serialize, Clone)]
pub struct TelemetrySource {
    pub kind: &'static str,
    pub version: &'static str,
    pub simulated: bool,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct RunnerIdentity {
    pub gate: i32,
    pub chara_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub trainer_name: Option<String>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct RunnerFrame {
    pub gate: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub distance: Option<f32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub speed: Option<f32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hp: Option<f32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub max_hp: Option<f32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub phase: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cur_order: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub finished: Option<bool>,
}

#[derive(Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum TelemetryPayload {
    #[serde(rename_all = "camelCase")]
    Heartbeat {
        schema_version: u32,
        source: TelemetrySource,
        session_id: String,
        seq: u64,
        sent_at_ms: u64,
        unavailable_fields: Vec<String>,
    },
    #[serde(rename_all = "camelCase")]
    RaceDetected {
        schema_version: u32,
        source: TelemetrySource,
        session_id: String,
        seq: u64,
        sent_at_ms: u64,
        race_key: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        course_distance: Option<i32>,
        runners: Vec<RunnerIdentity>,
    },
    #[serde(rename_all = "camelCase")]
    Frame {
        schema_version: u32,
        source: TelemetrySource,
        session_id: String,
        seq: u64,
        sent_at_ms: u64,
        race_key: String,
        runners: Vec<RunnerFrame>,
    },
    #[serde(rename_all = "camelCase")]
    RunnerFinished {
        schema_version: u32,
        source: TelemetrySource,
        session_id: String,
        seq: u64,
        sent_at_ms: u64,
        race_key: String,
        gate: i32,
        #[serde(skip_serializing_if = "Option::is_none")]
        cur_order: Option<i32>,
    },
    #[serde(rename_all = "camelCase")]
    RaceEnded {
        schema_version: u32,
        source: TelemetrySource,
        session_id: String,
        seq: u64,
        sent_at_ms: u64,
        race_key: String,
    },
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_heartbeat_matching_bridge_schema() {
        let msg = TelemetryPayload::Heartbeat {
            schema_version: TELEMETRY_SCHEMA_VERSION,
            source: TelemetrySource {
                kind: "hachimi-plugin",
                version: "0.1.0",
                simulated: false,
            },
            session_id: "s1".to_string(),
            seq: 0,
            sent_at_ms: 1000,
            unavailable_fields: vec!["HorseRaceInfo._maxSpeedInRace".to_string()],
        };
        let v: serde_json::Value = serde_json::to_value(&msg).unwrap();
        assert_eq!(v["type"], "heartbeat");
        assert_eq!(v["schemaVersion"], 1);
        assert_eq!(v["source"]["simulated"], false);
        assert_eq!(v["unavailableFields"][0], "HorseRaceInfo._maxSpeedInRace");
    }
}
