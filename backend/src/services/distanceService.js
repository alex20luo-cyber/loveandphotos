const axios = require('axios');

// Google Maps API service for distance calculations
class DistanceService {
  constructor() {
    this.apiKey = process.env.GOOGLE_MAPS_API_KEY;
    this.baseUrl = 'https://maps.googleapis.com/maps/api';
  }

  // Calculate distance between two addresses
  async calculateDistance(origin, destination) {
    try {
      if (!this.apiKey) {
        throw new Error('Google Maps API key not configured');
      }

      const response = await axios.get(`${this.baseUrl}/distancematrix/json`, {
        params: {
          origins: origin,
          destinations: destination,
          units: 'imperial',
          key: this.apiKey
        }
      });

      if (response.data.status !== 'OK') {
        throw new Error(`Google Maps API error: ${response.data.status}`);
      }

      const element = response.data.rows[0]?.elements[0];
      
      if (!element || element.status !== 'OK') {
        throw new Error(`Unable to calculate distance: ${element?.status}`);
      }

      return {
        distance: element.distance.value, // Distance in meters
        distanceText: element.distance.text,
        duration: element.duration.value, // Duration in seconds
        durationText: element.duration.text,
        status: 'OK'
      };

    } catch (error) {
      console.error('❌ Distance calculation error:', error);
      throw error;
    }
  }

  // Get coordinates for an address
  async getCoordinates(address) {
    try {
      if (!this.apiKey) {
        throw new Error('Google Maps API key not configured');
      }

      const response = await axios.get(`${this.baseUrl}/geocode/json`, {
        params: {
          address: address,
          key: this.apiKey
        }
      });

      if (response.data.status !== 'OK') {
        throw new Error(`Google Maps Geocoding error: ${response.data.status}`);
      }

      const result = response.data.results[0];
      if (!result) {
        throw new Error('Address not found');
      }

      return {
        latitude: result.geometry.location.lat,
        longitude: result.geometry.location.lng,
        formattedAddress: result.formatted_address,
        placeId: result.place_id
      };

    } catch (error) {
      console.error('❌ Geocoding error:', error);
      throw error;
    }
  }

  // Calculate travel fee based on distance
  async calculateTravelFee(eventAddress, talentServiceAreas) {
    try {
      const settings = await this.getSystemSettings();
      const thresholdMiles = parseFloat(settings.travel_fee_threshold_miles);
      const feePerMile = parseFloat(settings.travel_fee_per_mile);

      // Find the nearest talent service area
      let nearestDistance = Infinity;
      let nearestArea = null;

      for (const area of talentServiceAreas) {
        try {
          const distance = await this.calculateDistance(eventAddress, area);
          const distanceMiles = distance.distance * 0.000621371; // Convert meters to miles

          if (distanceMiles < nearestDistance) {
            nearestDistance = distanceMiles;
            nearestArea = area;
          }
        } catch (error) {
          console.error(`❌ Error calculating distance to ${area}:`, error);
          continue;
        }
      }

      if (nearestDistance === Infinity) {
        throw new Error('Unable to calculate distance to any service area');
      }

      // Calculate travel fee if distance exceeds threshold
      let travelFee = 0;
      let feeCalculation = null;

      if (nearestDistance > thresholdMiles) {
        const excessMiles = nearestDistance - thresholdMiles;
        travelFee = Math.ceil(excessMiles) * feePerMile; // Round up to nearest mile

        feeCalculation = {
          eventAddress,
          nearestServiceArea: nearestArea,
          distanceMiles: Math.round(nearestDistance * 100) / 100,
          thresholdMiles,
          excessMiles: Math.ceil(excessMiles),
          feePerMile,
          totalFee: travelFee
        };
      }

      return {
        travelFee,
        feeCalculation,
        nearestDistance: Math.round(nearestDistance * 100) / 100,
        nearestServiceArea: nearestArea
      };

    } catch (error) {
      console.error('❌ Travel fee calculation error:', error);
      throw error;
    }
  }

  // Calculate mileage fee between ceremony and reception
  async calculateMileageFee(ceremonyAddress, receptionAddress) {
    try {
      const settings = await this.getSystemSettings();
      const thresholdMiles = parseFloat(settings.mileage_fee_threshold_miles);
      const feePerMile = parseFloat(settings.mileage_fee_per_mile);

      const distance = await this.calculateDistance(ceremonyAddress, receptionAddress);
      const distanceMiles = distance.distance * 0.000621371; // Convert meters to miles

      let mileageFee = 0;
      let feeCalculation = null;

      if (distanceMiles > thresholdMiles) {
        const excessMiles = distanceMiles - thresholdMiles;
        mileageFee = Math.ceil(excessMiles) * feePerMile;

        feeCalculation = {
          ceremonyAddress,
          receptionAddress,
          distanceMiles: Math.round(distanceMiles * 100) / 100,
          thresholdMiles,
          excessMiles: Math.ceil(excessMiles),
          feePerMile,
          totalFee: mileageFee
        };
      }

      return {
        mileageFee,
        feeCalculation,
        distanceMiles: Math.round(distanceMiles * 100) / 100
      };

    } catch (error) {
      console.error('❌ Mileage fee calculation error:', error);
      throw error;
    }
  }

  // Get system settings
  async getSystemSettings() {
    try {
      const { query } = require('../config/database');
      const result = await query(`
        SELECT setting_key, setting_value 
        FROM system_settings 
        WHERE setting_key IN ('travel_fee_threshold_miles', 'mileage_fee_threshold_miles', 'travel_fee_per_mile', 'mileage_fee_per_mile')
      `);

      const settings = {};
      result.rows.forEach(row => {
        settings[row.setting_key] = row.setting_value;
      });

      return settings;
    } catch (error) {
      console.error('❌ Error getting system settings:', error);
      // Return default values if database query fails
      return {
        travel_fee_threshold_miles: '60',
        mileage_fee_threshold_miles: '20',
        travel_fee_per_mile: '2.00',
        mileage_fee_per_mile: '1.50'
      };
    }
  }

  // Batch calculate distances for multiple events
  async batchCalculateDistances(events) {
    const results = [];
    
    for (const event of events) {
      try {
        const travelFee = await this.calculateTravelFee(
          event.ceremonyAddress,
          event.talentServiceAreas
        );

        const mileageFee = await this.calculateMileageFee(
          event.ceremonyAddress,
          event.receptionAddress
        );

        results.push({
          eventId: event.id,
          travelFee: travelFee.travelFee,
          mileageFee: mileageFee.mileageFee,
          travelFeeCalculation: travelFee.feeCalculation,
          mileageFeeCalculation: mileageFee.feeCalculation
        });
      } catch (error) {
        console.error(`❌ Error calculating fees for event ${event.id}:`, error);
        results.push({
          eventId: event.id,
          error: error.message,
          travelFee: 0,
          mileageFee: 0
        });
      }
    }

    return results;
  }

  // Validate address format
  validateAddress(address) {
    if (!address || typeof address !== 'string') {
      return false;
    }

    // Basic validation - address should have at least 10 characters
    // and contain numbers (street number)
    return address.length >= 10 && /\d/.test(address);
  }

  // Format address for API calls
  formatAddress(address, city, state, zip) {
    if (address && city && state) {
      return `${address}, ${city}, ${state} ${zip || ''}`.trim();
    }
    return null;
  }
}

module.exports = new DistanceService();
