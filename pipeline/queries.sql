-- 1. City-level Ride Completion Rate (RCR), Avg ETA P-Delta, and Avg Completed Fare
WITH city_metrics AS (
    SELECT
        city,
        COUNT(*) AS total_requests,
        SUM(CASE WHEN ride_status = 'completed' THEN 1 ELSE 0 END) AS completed_rides,
        ROUND(AVG(eta_p_delta_min), 2) AS avg_eta_p_delta_min,
        ROUND(AVG(CASE WHEN ride_status = 'completed' THEN fare_inr END), 2) AS avg_completed_fare_inr
    FROM ride_telemetry
    GROUP BY city
)
SELECT
    city,
    total_requests,
    completed_rides,
    ROUND(100.0 * completed_rides / total_requests, 2) AS rcr_pct,
    avg_eta_p_delta_min,
    avg_completed_fare_inr
FROM city_metrics
ORDER BY rcr_pct DESC;


-- 2. Top Cancellation Hotspot Clusters
WITH cluster_cancellations AS (
    SELECT
        city,
        cluster_name,
        COUNT(*) AS total_requests,
        SUM(CASE WHEN ride_status != 'completed' THEN 1 ELSE 0 END) AS cancelled_rides,
        SUM(CASE WHEN ride_status = 'cancelled_rider' THEN 1 ELSE 0 END) AS rider_cancels,
        SUM(CASE WHEN ride_status = 'cancelled_captain' THEN 1 ELSE 0 END) AS captain_cancels
    FROM ride_telemetry
    GROUP BY city, cluster_name
)
SELECT
    city,
    cluster_name,
    total_requests,
    cancelled_rides,
    ROUND(100.0 * cancelled_rides / total_requests, 2) AS cancel_rate_pct,
    rider_cancels,
    captain_cancels
FROM cluster_cancellations
ORDER BY cancelled_rides DESC
LIMIT 10;


-- 3. Peak AM/PM vs Midday/Late Night Performance
WITH time_buckets AS (
    SELECT
        *,
        CASE
            WHEN CAST(strftime('%H', request_timestamp) AS INTEGER) BETWEEN 7 AND 10 THEN 'Peak AM (07-10)'
            WHEN CAST(strftime('%H', request_timestamp) AS INTEGER) BETWEEN 17 AND 21 THEN 'Peak PM (17-21)'
            WHEN CAST(strftime('%H', request_timestamp) AS INTEGER) BETWEEN 11 AND 16 THEN 'Midday (11-16)'
            ELSE 'Late Night (22-06)'
        END AS time_window
    FROM ride_telemetry
)
SELECT
    time_window,
    COUNT(*) AS total_requests,
    ROUND(100.0 * SUM(CASE WHEN ride_status = 'completed' THEN 1 ELSE 0 END) / COUNT(*), 2) AS rcr_pct,
    ROUND(AVG(eta_p_delta_min), 2) AS avg_eta_p_delta_min,
    ROUND(AVG(CASE WHEN ride_status = 'completed' THEN fare_inr END), 2) AS avg_completed_fare_inr
FROM time_buckets
GROUP BY time_window
ORDER BY total_requests DESC;
